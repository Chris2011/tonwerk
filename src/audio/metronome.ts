import type { Disposable } from '@/shared/events';
import type { AudioEngine } from './audioEngine';
import type { SongTransport } from './songTransport';
import type { Beat, Transport } from './transport';

/** Click pitches: the downbeat is higher, so the bar can be heard. */
const ACCENT_HZ = 1500;
const BEAT_HZ = 1000;
const CLICK_S = 0.05;

/**
 * The metronome click: a short sine blip on every beat of the transport, while `enabled`. A song clicks along only when
 * asked (`inSong`), but always counts in.
 */
export class Metronome implements Disposable {
  enabled = false;
  inSong = false;
  /** 0 … 1, relative to the master volume. */
  volume = 0.8;
  private readonly subs: Disposable[];

  constructor(
    private readonly engine: AudioEngine,
    transport: Transport,
    song: SongTransport,
  ) {
    this.subs = [
      transport.beat.on((beat) => {
        if (this.enabled) {
          this.click(beat);
        }
      }),
      song.beat.on((beat) => {
        if (this.inSong || beat.countIn) {
          this.click(beat);
        }
      }),
    ];
  }

  private click({ time, inBar }: Pick<Beat, 'time' | 'inBar'>): void {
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
    this.subs.forEach((sub) => sub.dispose());
  }
}
