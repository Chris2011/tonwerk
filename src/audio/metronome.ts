import type { Disposable } from '@/shared/events';
import type { AudioEngine } from './audioEngine';
import type { Beat, Transport } from './transport';

/** Click pitches: the downbeat is higher, so the bar can be heard. */
const ACCENT_HZ = 1500;
const BEAT_HZ = 1000;
const CLICK_S = 0.05;

/** The metronome click: a short sine blip on every beat of the transport, while `enabled`. */
export class Metronome implements Disposable {
  enabled = false;
  /** 0 … 1, relative to the master volume. */
  volume = 0.8;
  private readonly sub: Disposable;

  constructor(
    private readonly engine: AudioEngine,
    transport: Transport,
  ) {
    this.sub = transport.beat.on((beat) => {
      if (this.enabled) {
        this.click(beat);
      }
    });
  }

  private click({ time, inBar }: Beat): void {
    const ctx = this.engine.context;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.value = inBar === 0 ? ACCENT_HZ : BEAT_HZ;
    // Fast attack and exponential decay: a click without a crackle at start or end.
    env.gain.setValueAtTime(0.0001, time);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, this.volume), time + 0.001);
    env.gain.exponentialRampToValueAtTime(0.0001, time + CLICK_S);
    osc.connect(env).connect(this.engine.master);
    osc.start(time);
    osc.stop(time + CLICK_S);
  }

  dispose(): void {
    this.sub.dispose();
  }
}
