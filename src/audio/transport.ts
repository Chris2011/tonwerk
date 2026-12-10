import { Emitter } from '@/shared/events';

export interface Beat {
  /** Audio clock time the beat sounds at (seconds, `AudioContext.currentTime`). */
  time: number;
  /** Beat number since start, from 0. */
  index: number;
  /** Beat within the bar, from 0; 0 is the downbeat. */
  inBar: number;
}

export interface Timer {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

/** How often the scheduler wakes up, and how far ahead it schedules (the "two clocks" pattern). */
export const TICK_MS = 25;
export const LOOKAHEAD_S = 0.1;

export const systemTimer: Timer = { set: (fn, ms) => setInterval(fn, ms), clear: (h) => clearInterval(h as number) };

/**
 * Musical time: tempo, start/stop, position in beats. A JavaScript timer wakes up every 25 ms and
 * announces every beat of the next 100 ms with its exact audio clock time, so listeners (metronome,
 * players) schedule sound sample-accurately although timers jitter.
 */
export class Transport {
  readonly beat = new Emitter<Beat>();
  /** It started (true) or stopped (false) – maybe because something else plays now. */
  readonly running = new Emitter<boolean>();
  private bpmValue = 120;
  beatsPerBar = 4;
  /** Position is `anchor.beat + (now − anchor.time) · bpm / 60`. */
  private anchor = { time: 0, beat: 0 };
  private nextBeat = 0;
  private handle: unknown;

  constructor(
    private readonly now: () => number,
    private readonly timer: Timer = systemTimer,
  ) {}

  get playing(): boolean {
    return this.handle !== undefined;
  }

  get bpm(): number {
    return this.bpmValue;
  }

  /** Position in beats (fractional); 0 when stopped. */
  get position(): number {
    return this.playing ? this.anchor.beat + ((this.now() - this.anchor.time) * this.bpmValue) / 60 : 0;
  }

  /** Changes the tempo without a jump in position. */
  setBpm(bpm: number): void {
    if (!(bpm >= 20 && bpm <= 400)) {
      throw new RangeError(`Tempo ${bpm} is outside 20–400 BPM`);
    }
    if (this.playing) {
      this.anchor = { time: this.now(), beat: this.position };
    }
    this.bpmValue = bpm;
  }

  /** Starts at beat 0; `at` lets the first beat sound a moment later than now. */
  start(at = this.now()): void {
    this.timer.clear(this.handle);
    this.anchor = { time: at, beat: 0 };
    this.nextBeat = 0;
    this.handle = this.timer.set(() => this.schedule(), TICK_MS);
    this.running.emit(true);
    this.schedule();
  }

  stop(): void {
    if (this.handle !== undefined) {
      this.timer.clear(this.handle);
      this.handle = undefined;
      this.running.emit(false);
    }
  }

  private timeOf(beat: number): number {
    return this.anchor.time + ((beat - this.anchor.beat) * 60) / this.bpmValue;
  }

  private schedule(): void {
    const horizon = this.now() + LOOKAHEAD_S;
    while (this.timeOf(this.nextBeat) < horizon) {
      const index = this.nextBeat++;
      this.beat.emit({ time: this.timeOf(index), index, inBar: index % this.beatsPerBar });
    }
  }
}
