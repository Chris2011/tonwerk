import type { AudioEngine } from '@/audio/audioEngine';
import { AppError } from '@/shared/errors';
import { toDisposable, type Disposable } from '@/shared/events';

export interface InputDevice {
  id: string;
  /** Empty until the user has granted access once (browser privacy rule). */
  label: string;
}

export type InputPermission = 'granted' | 'denied' | 'prompt' | 'unknown';

/** A user of the shared input; `release()` when done. The microphone closes when the last user releases. */
export interface InputHandle extends Disposable {
  /** Raw signal; stays the same node when the device changes. Connect it to analysers, never to the master bus (feedback). */
  source: AudioNode;
  deviceId: string | undefined;
}

/**
 * Raw signal: the browser's voice filters change pitch and level, so they are always off (CLAUDE.md).
 */
export const RAW_CONSTRAINTS = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: { ideal: 1 },
} satisfies MediaTrackConstraints;

const ERROR_CODES: Record<string, string> = {
  NotAllowedError: 'input.denied',
  SecurityError: 'input.denied',
  NotFoundError: 'input.noDevice',
  OverconstrainedError: 'input.noDevice',
  NotReadableError: 'input.busy',
  AbortError: 'input.busy',
};

/**
 * Microphone and line-in. One stream is shared by everyone who opens it (tuner, analysis, play-along),
 * because iOS often refuses a second `getUserMedia`, and the browser's recording indicator should go off
 * as soon as nobody listens any more.
 */
export class AudioInput {
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  /** Stable node every user connects to; the current stream feeds it. */
  private bus?: GainNode;
  private deviceId?: string;
  private users = 0;

  constructor(
    private readonly engine: AudioEngine,
    private readonly media: MediaDevices | undefined = globalThis.navigator?.mediaDevices,
    private readonly permissions: Permissions | undefined = globalThis.navigator?.permissions,
  ) {}

  get open(): boolean {
    return !!this.stream;
  }

  async permission(): Promise<InputPermission> {
    try {
      const status = await this.permissions?.query({ name: 'microphone' as PermissionName });
      return status?.state ?? 'unknown';
    } catch {
      return 'unknown'; // Firefox and older Safari do not know the "microphone" permission
    }
  }

  async listDevices(): Promise<InputDevice[]> {
    const devices = await this.requireMedia().enumerateDevices();
    return devices.filter((d) => d.kind === 'audioinput').map((d) => ({ id: d.deviceId, label: d.label }));
  }

  /**
   * Opens the input (asks for permission the first time). Call it from a click handler, together with
   * `engine.resume()`. Asking for another device while open switches the shared stream for everyone.
   */
  async acquire(deviceId?: string): Promise<InputHandle> {
    if (!this.stream || (deviceId && deviceId !== this.deviceId)) {
      await this.openStream(deviceId);
    }
    this.users++;
    const release = toDisposable(() => {
      this.users--;
      if (this.users === 0) {
        this.close();
      }
    });
    return { source: this.bus!, deviceId: this.deviceId, dispose: () => release.dispose() };
  }

  private async openStream(deviceId: string | undefined): Promise<void> {
    const media = this.requireMedia();
    let stream: MediaStream;
    try {
      stream = await media.getUserMedia({ audio: { ...RAW_CONSTRAINTS, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } });
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      throw new AppError(ERROR_CODES[name] ?? 'input.failed', `Opening the microphone failed: ${name || String(error)}`, {
        detail: name,
      });
    }
    this.close();
    const ctx = this.engine.context;
    this.bus ??= ctx.createGain();
    this.stream = stream;
    this.source = ctx.createMediaStreamSource(stream);
    this.source.connect(this.bus);
    this.deviceId = stream.getAudioTracks()[0]?.getSettings().deviceId ?? deviceId;
  }

  private close(): void {
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.source = undefined;
  }

  private requireMedia(): MediaDevices {
    if (!this.media?.getUserMedia) {
      throw new AppError('input.unsupported', 'No microphone access: needs a secure context (https) and a browser with getUserMedia');
    }
    return this.media;
  }
}
