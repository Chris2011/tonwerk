import type { AudioEngine } from '@/audio/audioEngine';
import { AppError } from '@/shared/errors';
import { Emitter, toDisposable, type Disposable } from '@/shared/events';

export interface InputDevice {
  id: string;
  /** Empty until the user has granted access once (browser privacy rule). */
  label: string;
}

export type InputPermission = 'granted' | 'denied' | 'prompt' | 'unknown';

/** Which signal a user wants: all channels mixed to mono, or one channel of the device (0 = first input). */
export type InputChannel = 'mix' | number;

export interface AcquireOptions {
  /** A device from `listDevices()`; default: the browser's default input. */
  deviceId?: string;
  channel?: InputChannel;
}

/** A user of the shared input; `dispose()` when done. The microphone closes when the last user is gone. */
export interface InputHandle extends Disposable {
  /**
   * Raw signal of the chosen channel; stays the same node when the device changes. Connect it to analysers,
   * never to the master bus (feedback).
   */
  source: AudioNode;
  deviceId: string | undefined;
  /** Channels the device delivers (browsers give at most 2 on many systems). */
  channels: number;
}

/** What plugins use of the input (the `input` service). */
export interface MicrophoneInput {
  /** Someone listens right now (tuner, analysis, play-along …) – e.g. to keep quiet while it does. */
  readonly open: boolean;
  permission(): Promise<InputPermission>;
  listDevices(): Promise<InputDevice[]>;
  acquire(options?: AcquireOptions): Promise<InputHandle>;
  /** Called when a device is plugged in or removed (USB interface, headset …). */
  onDevicesChanged(listener: () => void): Disposable;
}

/**
 * Raw signal: the browser's voice filters change pitch and level, so they are always off (CLAUDE.md).
 * Up to 8 channels, so a second input of an audio interface can be chosen where the browser allows it.
 */
export const RAW_CONSTRAINTS = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: { ideal: 8 },
} satisfies MediaTrackConstraints;

const MAX_CHANNELS = 8;

const ERROR_CODES: Record<string, string> = {
  NotAllowedError: 'input.denied',
  SecurityError: 'input.denied',
  NotFoundError: 'input.noDevice',
  OverconstrainedError: 'input.noDevice',
  NotReadableError: 'input.busy',
  AbortError: 'input.busy',
};

const errorName = (error: unknown) => (error instanceof Error ? error.name : '');

/**
 * Microphone, line-in and USB audio interfaces. One stream is shared by everyone who opens it (tuner,
 * analysis, play-along), because iOS often refuses a second `getUserMedia`, and the browser's recording
 * indicator should go off as soon as nobody listens. Each user picks a channel: the stream feeds a splitter,
 * and every channel (and the mono mix) has a stable bus node that survives device switches.
 */
export class AudioInput implements MicrophoneInput {
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private splitter?: ChannelSplitterNode;
  private mixBus?: GainNode;
  private readonly channelBuses = new Map<number, GainNode>();
  private deviceId?: string;
  private channelCount = 1;
  private users = 0;
  private readonly devicesChanged = new Emitter<void>();

  constructor(
    private readonly engine: AudioEngine,
    private readonly media: MediaDevices | undefined = globalThis.navigator?.mediaDevices,
    private readonly permissions: Permissions | undefined = globalThis.navigator?.permissions,
  ) {
    this.media?.addEventListener?.('devicechange', () => this.devicesChanged.emit());
  }

  get open(): boolean {
    return !!this.stream;
  }

  onDevicesChanged(listener: () => void): Disposable {
    return this.devicesChanged.on(listener);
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
   * A device that is gone falls back to the default input.
   */
  async acquire({ deviceId, channel = 'mix' }: AcquireOptions = {}): Promise<InputHandle> {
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
    return { source: this.bus(channel), deviceId: this.deviceId, channels: this.channelCount, dispose: () => release.dispose() };
  }

  /** The stable node for a channel; created once and fed by every stream that opens later. */
  private bus(channel: InputChannel): GainNode {
    const ctx = this.engine.context;
    if (channel === 'mix') {
      // One input channel, "speakers" interpretation: the browser downmixes stereo and more to mono.
      if (!this.mixBus) {
        this.mixBus = ctx.createGain();
        Object.assign(this.mixBus, { channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
      }
      return this.mixBus;
    }
    const index = Math.max(0, Math.min(MAX_CHANNELS - 1, Math.floor(channel)));
    let bus = this.channelBuses.get(index);
    if (!bus) {
      bus = ctx.createGain();
      this.channelBuses.set(index, bus);
      this.splitter?.connect(bus, index);
    }
    return bus;
  }

  private async openStream(deviceId: string | undefined): Promise<void> {
    const stream = await this.getStream(deviceId);
    this.close();
    const ctx = this.engine.context;
    const settings = stream.getAudioTracks()[0]?.getSettings();
    this.stream = stream;
    this.deviceId = settings?.deviceId ?? deviceId;
    this.channelCount = settings?.channelCount ?? 1;
    this.source = ctx.createMediaStreamSource(stream);
    this.splitter = ctx.createChannelSplitter(MAX_CHANNELS);
    this.source.connect(this.splitter);
    this.source.connect(this.bus('mix'));
    this.channelBuses.forEach((bus, index) => this.splitter!.connect(bus, index));
  }

  private async getStream(deviceId: string | undefined): Promise<MediaStream> {
    const media = this.requireMedia();
    const audio = { ...RAW_CONSTRAINTS, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) };
    try {
      return await media.getUserMedia({ audio });
    } catch (error) {
      if (deviceId && errorName(error) === 'OverconstrainedError') {
        return this.getStream(undefined); // the chosen device was unplugged: use the default input
      }
      const name = errorName(error);
      throw new AppError(ERROR_CODES[name] ?? 'input.failed', `Opening the microphone failed: ${name || String(error)}`, { detail: name });
    }
  }

  private close(): void {
    this.source?.disconnect();
    this.splitter?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.source = undefined;
    this.splitter = undefined;
  }

  private requireMedia(): MediaDevices {
    if (!this.media?.getUserMedia) {
      throw new AppError('input.unsupported', 'No microphone access: needs a secure context (https) and a browser with getUserMedia');
    }
    return this.media;
  }
}
