import type { Timeline } from '@/project/timeline';
import { PPQ } from '@/project/types';
import { Emitter } from '@/shared/events';
import { LOOKAHEAD_S, systemTimer, TICK_MS, type Beat, type Timer } from './transport';

/** A stretch of the song: `from` … `to` (seconds of the song, `to` not included) sounds from `time` on the audio clock. */
export interface Stretch {
  time: number;
  from: number;
  to: number;
}

export interface SongBeat extends Pick<Beat, 'time' | 'inBar'> {
  /** It counts in: the song itself has not begun. */
  countIn: boolean;
}

export interface LoopRange {
  startTick: number;
  endTick: number;
}

/** From the button to the first sound (seconds): time to schedule it. */
const START_S = 0.05;
/** A shorter loop is none (seconds): it would be a buzz. */
const MIN_LOOP_S = 0.02;

/**
 * The clock of a song (ADR-007): plays from anywhere, seeks, loops. Its position is in seconds of the song, run by the
 * audio clock. Whoever sounds – clips, notes, the click – asks for the `stretches` ahead and schedules what lies in
 * them, and drops all of it on `changed`.
 */
export class SongTransport {
  /** Every beat a moment ahead while playing, and those that count in. */
  readonly beat = new Emitter<SongBeat>();
  /** It started, stopped or jumped, or its loop or tempo changed: what was scheduled holds no longer. */
  readonly changed = new Emitter<void>();
  /** While playing, `song` sounds at `time`; until then it counts in. */
  private anchor = { time: 0, song: 0 };
  private loopTicks: LoopRange | undefined;
  private countIn: SongBeat[] = [];
  /** Beats are announced up to here (audio clock). */
  private announced = 0;
  private handle: unknown;

  constructor(
    private readonly now: () => number,
    private current: Timeline,
    private readonly timer: Timer = systemTimer,
  ) {}

  get playing(): boolean {
    return this.handle !== undefined;
  }

  /** Seconds from the start of the song; stays where it is while stopped or counting in. */
  get position(): number {
    return this.playing ? this.songAt(Math.max(this.now(), this.anchor.time)) : this.anchor.song;
  }

  get positionTick(): number {
    return this.tickAt(this.position);
  }

  get loop(): LoopRange | undefined {
    return this.loopTicks;
  }

  /** Plays on from the position, after `countInBars` bars of clicks. The audio context must be running. */
  play(countInBars = 0): void {
    if (this.playing) {
      return;
    }
    const start = this.now() + START_S;
    const { beats, seconds } = this.countInTo(this.anchor.song, countInBars);
    this.anchor.time = start + seconds;
    this.announced = this.anchor.time;
    this.countIn = beats.map(({ before, inBar }) => ({ time: this.anchor.time - before, inBar, countIn: true }));
    this.handle = this.timer.set(() => this.announce(), TICK_MS);
    this.changed.emit();
    this.announce();
  }

  /** Stops where it is. */
  stop(): void {
    if (!this.playing) {
      return;
    }
    this.anchor.song = this.position;
    this.timer.clear(this.handle);
    this.handle = undefined;
    this.countIn = [];
    this.changed.emit();
  }

  /** Jumps to this second of the song, playing on if it plays. */
  seek(seconds: number): void {
    this.anchor = { time: this.now() + START_S, song: Math.max(0, seconds) };
    this.announced = this.anchor.time;
    this.countIn = [];
    this.changed.emit();
  }

  /** Plays this range over and over – once it gets there; past its end the song just goes on. */
  setLoop(loop: LoopRange | undefined): void {
    if (loop && !(loop.startTick >= 0 && loop.endTick > loop.startTick)) {
      throw new RangeError(`A loop cannot go from ${loop.startTick} to ${loop.endTick}`);
    }
    this.hold();
    this.loopTicks = loop && { ...loop };
    this.changed.emit();
  }

  /** The tempo or the meter changed, or another song was opened: the position stays at its bar and beat. */
  setTimeline(timeline: Timeline): void {
    this.hold();
    const tick = this.tickAt(this.anchor.song);
    this.current = timeline;
    this.anchor.song = this.secondsAt(tick);
    this.changed.emit();
  }

  /** The tempo and meter it plays by. */
  get timeline(): Timeline {
    return this.current;
  }

  secondsAt(tick: number): number {
    return this.current.ms(tick) / 1000;
  }

  tickAt(seconds: number): number {
    return this.current.tick(seconds * 1000);
  }

  /** What of the song sounds between two times on the audio clock: more than one stretch where it loops. */
  stretches(fromTime: number, toTime: number): Stretch[] {
    const out: Stretch[] = [];
    let time = Math.max(fromTime, this.anchor.time);
    if (!this.playing || time >= toTime) {
      return out;
    }
    const loop = this.loopSeconds();
    for (let pass = this.passAt(time); ; pass++) {
      const from = this.songAt(time, pass);
      const ends = loop ? this.passStart(pass + 1) : Infinity;
      if (ends >= toTime) {
        out.push({ time, from, to: this.songAt(toTime, pass) });
        return out;
      }
      if (loop && from < loop.end) {
        out.push({ time, from, to: loop.end });
      }
      time = ends;
    }
  }

  /** Makes now the anchor, so that a change from here on does not move what was. Keeps a count-in going. */
  private hold(): void {
    if (this.playing && this.now() > this.anchor.time) {
      const time = this.now();
      this.anchor = { time, song: this.songAt(time) };
    }
  }

  /** The loop, if it is ahead or the position is in it. */
  private loopSeconds(): { start: number; end: number } | undefined {
    if (!this.loopTicks) {
      return undefined;
    }
    const loop = { start: this.secondsAt(this.loopTicks.startTick), end: this.secondsAt(this.loopTicks.endTick) };
    return loop.end - loop.start >= MIN_LOOP_S && this.anchor.song < loop.end ? loop : undefined;
  }

  /** How often the loop has begun again by this time. */
  private passAt(time: number): number {
    const loop = this.loopSeconds();
    const past = loop ? time - this.passStart(1) : -1;
    return loop && past >= 0 ? Math.floor(past / (loop.end - loop.start)) + 1 : 0;
  }

  /** When (audio clock) the loop begins again for the nth time; 0: when playing began. */
  private passStart(pass: number): number {
    const loop = this.loopSeconds();
    return loop && pass ? this.anchor.time + (loop.end - this.anchor.song) + (pass - 1) * (loop.end - loop.start) : this.anchor.time;
  }

  /** The second of the song that sounds at this time. */
  private songAt(time: number, pass = this.passAt(time)): number {
    const start = pass ? this.loopSeconds()!.start : this.anchor.song;
    const song = start + Math.max(0, time - this.passStart(pass));
    return pass ? Math.min(song, this.loopSeconds()!.end) : song;
  }

  /** The beats that lead up to a place in the song, at its tempo – on the grid of its bar, so it may be mid-bar. */
  private countInTo(song: number, bars: number): { beats: { before: number; inBar: number }[]; seconds: number } {
    const tick = this.tickAt(song);
    const bar = this.current.bar(tick);
    const { numerator, denominator } = this.current.meter(bar);
    const step = (PPQ * 4) / denominator;
    const perTick = this.secondsAt(tick + 1) - this.secondsAt(tick);
    const ticks = bars * numerator * step;
    const start = this.current.barStart(bar);
    const beats = [];
    // a thousandth of a tick: rounding must not drop the first beat, nor count the one the song begins with
    for (let n = Math.ceil((tick - ticks - start) / step - 0.001); start + n * step < tick - 1; n++) {
      beats.push({ before: (tick - start - n * step) * perTick, inBar: ((n % numerator) + numerator) % numerator });
    }
    return { beats: ticks ? beats : [], seconds: ticks * perTick };
  }

  private announce(): void {
    const now = this.now();
    const horizon = now + LOOKAHEAD_S;
    while (this.countIn[0] && this.countIn[0].time < horizon) {
      this.beat.emit(this.countIn.shift()!);
    }
    // after a stall the beats that were missed stay silent, instead of all sounding at once
    const from = Math.max(this.announced, now);
    if (horizon <= from) {
      return;
    }
    this.announced = horizon;
    for (const stretch of this.stretches(from, horizon)) {
      for (const { song, inBar } of this.beatsIn(stretch)) {
        this.beat.emit({ time: stretch.time + song - stretch.from, inBar, countIn: false });
      }
    }
  }

  private beatsIn({ from, to }: Stretch): { song: number; inBar: number }[] {
    const beats = [];
    for (let bar = this.current.bar(this.tickAt(from)); ; bar++) {
      const { numerator, denominator } = this.current.meter(bar);
      const start = this.current.barStart(bar);
      for (let inBar = 0; inBar < numerator; inBar++) {
        const song = this.secondsAt(start + (inBar * PPQ * 4) / denominator);
        if (song >= to) {
          return beats;
        }
        if (song >= from) {
          beats.push({ song, inBar });
        }
      }
    }
  }
}
