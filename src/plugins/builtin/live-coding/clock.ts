import { PPQ, type ServiceMap } from '@/plugin-api';
import { BAR } from './pattern';
import { notesOfBar, type Program } from './program';

type Song = Pick<ServiceMap['audio']['song'], 'stretches' | 'tickAt' | 'secondsAt' | 'positionTick' | 'timeline'>;

/** Where the music is: ticks from its start, at a time on the audio clock. */
export interface Clock {
  /** What sounds between two times: from tick to tick (`to` not included), and when a tick of it does. */
  stretches(from: number, to: number): { from: number; to: number; timeOf(tick: number): number }[];
  /** The bar a tick is in, and where it begins; the first is 0. */
  bar(tick: number): number;
  barStart(bar: number): number;
  position(): number;
}

/** A clock of its own, in the tempo of the program. */
export function ownClock(now: () => number, start: number, first: number): Clock & { setTempo(bpm: number, from: number): void } {
  let bpm = first;
  /** It goes on from here. */
  let mark = { time: start, tick: 0 };
  const perSecond = () => (bpm * PPQ) / 60;
  const tickAt = (time: number) => mark.tick + (time - mark.time) * perSecond();
  return {
    stretches: (from, to) => [{ from: tickAt(from), to: tickAt(to), timeOf: (tick) => mark.time + (tick - mark.tick) / perSecond() }],
    bar: (tick) => Math.floor(tick / BAR),
    barStart: (bar) => bar * BAR,
    position: () => Math.max(0, tickAt(now())),
    /** `from`: what is scheduled up to then sounds in the old tempo. */
    setTempo(to, from) {
      mark = { time: from, tick: tickAt(from) };
      bpm = to;
    },
  };
}

/** The clock of the open song: its tempo, its bars, its loop. */
export const songClock = (song: Song): Clock => ({
  stretches: (from, to) =>
    song.stretches(from, to).map((s) => ({
      from: song.tickAt(s.from),
      to: song.tickAt(s.to),
      timeOf: (tick) => s.time + song.secondsAt(tick) - s.from,
    })),
  bar: (tick) => song.timeline.bar(tick),
  barStart: (bar) => song.timeline.barStart(bar),
  position: () => song.positionTick,
});

// a thousandth of a tick: a note on the seam of two stretches plays once, not never
const exact = (tick: number) => Math.round(tick * 1000) / 1000;

/** The notes of a program that begin between two times, with the times they sound at. */
export function notesBetween({ lines }: Program, clock: Clock, from: number, to: number) {
  return clock.stretches(from, to).flatMap((stretch) => {
    const [start, end] = [Math.max(0, exact(stretch.from)), exact(stretch.to)];
    const notes = [];
    for (let bar = clock.bar(start); clock.barStart(bar) < end; bar++) {
      const at = clock.barStart(bar);
      for (const line of lines) {
        for (const { tick, durationTicks, pitch, velocity } of notesOfBar(line, bar, clock.barStart(bar + 1) - at)) {
          if (at + tick >= start && at + tick < end) {
            const time = stretch.timeOf(at + tick);
            notes.push({ part: line.part, pitch, velocity, time, duration: stretch.timeOf(at + tick + durationTicks) - time });
          }
        }
      }
    }
    return notes;
  });
}
