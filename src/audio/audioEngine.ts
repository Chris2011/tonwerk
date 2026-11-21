import { toDisposable, type Disposable } from '@/shared/events';

/**
 * The one AudioContext of the app and its master bus. The context is created on first use, because
 * browsers (iPad Safari above all) only let audio run after a user gesture: call `resume()` inside the
 * click handler that starts sound or the microphone.
 */
export class AudioEngine {
  private ctx?: AudioContext;
  private masterGain?: GainNode;

  constructor(private readonly create: () => AudioContext = () => new AudioContext({ latencyHint: 'interactive' })) {}

  get context(): AudioContext {
    if (!this.ctx) {
      this.ctx = this.create();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  /** Everything audible connects here, never straight to `destination`. */
  get master(): GainNode {
    void this.context;
    return this.masterGain!;
  }

  /** True once a context exists and runs. */
  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  /** Starts or wakes the context (iOS also suspends it on interruptions such as calls). */
  async resume(): Promise<void> {
    if (this.context.state !== 'running') {
      await this.context.resume();
    }
  }

  /** Master volume 0 … 1, faded over a few milliseconds so it does not click. */
  setVolume(volume: number): void {
    const v = Math.min(1, Math.max(0, volume));
    this.master.gain.setTargetAtTime(v, this.context.currentTime, 0.01);
  }

  /** Resumes on the first pointer or key gesture; disposes itself after that. */
  unlockOnGesture(target: EventTarget): Disposable {
    const events = ['pointerdown', 'keydown'] as const;
    const unlock = () => {
      sub.dispose();
      void this.resume();
    };
    const sub = toDisposable(() => events.forEach((e) => target.removeEventListener(e, unlock)));
    events.forEach((e) => target.addEventListener(e, unlock));
    return sub;
  }
}
