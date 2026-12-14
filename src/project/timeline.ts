import type { DeepReadonly } from 'vue';
import type { MeterEvent, Project } from './types';

/**
 * Song time (ADR-005): milliseconds from the start of the song as written, at 100 %. Ticks become milliseconds through
 * the tempo map, bars come from the meter map.
 */
export interface Timeline {
  /** Song time of a tick. */
  ms(tick: number): number;
  /** The tick at a song time. */
  tick(ms: number): number;
  /** Zero-based bar of a tick. */
  bar(tick: number): number;
  /** First tick of a zero-based bar. */
  barStart(bar: number): number;
  /** The meter of a zero-based bar. */
  meter(bar: number): MeterEvent;
}

const DEFAULT_BPM = 120;

export function timelineOf(project: DeepReadonly<Pick<Project, 'ppq' | 'tempoMap' | 'meterMap'>>): Timeline {
  const tempos = [...project.tempoMap].sort((a, b) => a.tick - b.tick);
  if (!tempos.length || tempos[0]!.tick > 0) {
    tempos.unshift({ tick: 0, bpm: tempos[0]?.bpm ?? DEFAULT_BPM });
  }
  /**
   * A stretch of tempo: from tick `at` at `bpm`, gliding to `to` bpm at its end when it ramps. Milliseconds into it from
   * ticks and back: at a steady tempo straight, on a ramp the integral of 1/bpm (a logarithm) and its inverse.
   */
  const msIn = (i: number, ticks: number) => {
    const { bpm, ramp } = tempos[i]!;
    const next = tempos[i + 1];
    const span = next ? next.tick - tempos[i]!.tick : 0;
    if (!ramp || !next || span <= 0 || next.bpm === bpm) {
      return (ticks / project.ppq) * (60_000 / bpm);
    }
    const slope = (next.bpm - bpm) / span;
    return (60_000 / project.ppq / slope) * Math.log((bpm + slope * ticks) / bpm);
  };
  const ticksIn = (i: number, ms: number) => {
    const { bpm, ramp } = tempos[i]!;
    const next = tempos[i + 1];
    const span = next ? next.tick - tempos[i]!.tick : 0;
    if (!ramp || !next || span <= 0 || next.bpm === bpm) {
      return (ms / (60_000 / bpm)) * project.ppq;
    }
    const slope = (next.bpm - bpm) / span;
    return (bpm * (Math.exp((ms * slope * project.ppq) / 60_000) - 1)) / slope;
  };
  // milliseconds at the start of each tempo change
  const starts: number[] = [0];
  for (let i = 1; i < tempos.length; i++) {
    starts.push(starts[i - 1]! + msIn(i - 1, tempos[i]!.tick - tempos[i - 1]!.tick));
  }
  const meters = [...project.meterMap].sort((a, b) => a.bar - b.bar);
  if (!meters.length || meters[0]!.bar > 0) {
    meters.unshift({ bar: 0, numerator: 4, denominator: 4 });
  }
  const barTicks = (m: { numerator: number; denominator: number }) => (project.ppq * 4 * m.numerator) / m.denominator;
  return {
    ms(tick) {
      let i = tempos.length - 1;
      while (i > 0 && tempos[i]!.tick > tick) {
        i--;
      }
      return starts[i]! + msIn(i, tick - tempos[i]!.tick);
    },
    tick(ms) {
      let i = tempos.length - 1;
      while (i > 0 && starts[i]! > ms) {
        i--;
      }
      return tempos[i]!.tick + ticksIn(i, ms - starts[i]!);
    },
    meter: (bar) => meters.filter((m) => m.bar <= bar).at(-1) ?? meters[0]!,
    bar(tick) {
      let bar = 0;
      let at = 0;
      for (let i = 0; i < meters.length; i++) {
        const length = barTicks(meters[i]!);
        const next = meters[i + 1];
        const end = next ? at + (next.bar - meters[i]!.bar) * length : Infinity;
        if (tick < end) {
          return bar + Math.floor((tick - at) / length);
        }
        bar = next!.bar;
        at = end;
      }
      return bar;
    },
    barStart(bar) {
      let at = 0;
      for (let i = 0; i < meters.length; i++) {
        const next = meters[i + 1];
        if (!next || bar < next.bar) {
          return at + (bar - meters[i]!.bar) * barTicks(meters[i]!);
        }
        at += (next.bar - meters[i]!.bar) * barTicks(meters[i]!);
      }
      return at;
    },
  };
}
