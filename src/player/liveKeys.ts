import type { Timer } from '@/audio/transport';
import type { Instrument } from '@/instruments/instruments';
import type { NoteEffectRegistry } from '@/noteEffects/noteEffects';
import { PPQ, type Note } from '@/project/types';

/** Repeated notes are handed over this long before they sound, checked this often. */
const AHEAD_S = 0.1;
const CHECK_MS = 25;
/** As long as a key held down may be (ticks): its end is not known yet. */
const HELD = 1e9;

export interface LiveClock {
  tickAt(time: number): number;
  timeAt(tick: number): number;
}
export interface LiveKeysDeps {
  now(): number;
  timer: Timer;
  instrument(): Instrument | undefined;
  chain(): ReturnType<NoteEffectRegistry['chain']>;
  /** Asked when the first key goes down: the song's while it plays, else one that begins with that key. */
  clock(): LiveClock;
}

/** Keys played live on one track through its note effects: a key may become several notes, or ones that repeat. */
export class LiveKeys {
  private readonly held = new Map<number, Note>();
  private clock: LiveClock | undefined;
  private handle: unknown;
  /** Repeated notes are scheduled up to here (audio clock). */
  private done = 0;
  private count = 0;

  constructor(private readonly deps: LiveKeysDeps) {}

  /** A key goes down; gives back how to let go of it. */
  down(pitch: number, velocity: number): () => void {
    const time = this.deps.now();
    const chain = this.deps.chain();
    if (!this.held.size) {
      this.clock = this.deps.clock();
      this.done = time;
    }
    const clock = this.clock!;
    const note: Note = { tick: Math.round(clock.tickAt(time)), durationTicks: HELD, pitch, velocity };
    if (!chain?.repeats) {
      const notes = chain ? chain.apply([note]) : [note];
      const instrument = this.deps.instrument();
      const letGo = notes.map((n) =>
        instrument?.hold({ pitch: n.pitch, velocity: n.velocity, time: Math.max(time, clock.timeAt(n.tick)) }),
      );
      return () => letGo.forEach((release) => release?.(this.deps.now()));
    }
    const id = this.count++;
    this.held.set(id, note);
    this.handle ??= this.deps.timer.set(() => this.repeat(), CHECK_MS);
    this.repeat();
    return () => {
      this.held.delete(id);
      if (!this.held.size) {
        this.stop();
      }
    };
  }

  stop(): void {
    this.held.clear();
    if (this.handle !== undefined) {
      this.deps.timer.clear(this.handle);
      this.handle = undefined;
    }
  }

  private repeat(): void {
    const clock = this.clock!;
    const to = this.deps.now() + AHEAD_S;
    // held past the end of the window: a note right at its edge is not lost
    const until = clock.tickAt(to) + PPQ;
    // shortcut: worked out from the first key on each time; keep the place in the row if somebody holds one for minutes
    const notes = [...this.held.values()].map((n) => ({ ...n, durationTicks: Math.max(1, until - n.tick) }));
    for (const n of this.deps.chain()?.apply(notes) ?? []) {
      const time = clock.timeAt(n.tick);
      if (time >= this.done && time < to) {
        const duration = clock.timeAt(n.tick + n.durationTicks) - time;
        this.deps.instrument()?.play({ pitch: n.pitch, velocity: n.velocity, time, duration });
      }
    }
    this.done = to;
  }
}
