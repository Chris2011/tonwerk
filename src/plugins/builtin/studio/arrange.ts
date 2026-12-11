import { FRAMES_PER_PEAK, PPQ, type Timeline } from '@/plugin-api';

/** Pixels a second. */
export const ZOOMS = [5, 10, 20, 40, 80, 160, 320] as const;
/** Height of a track and of the ruler above, width of a track's head (pixels). */
export const LANE = 72;
export const RULER = 28;
export const HEAD = 116;

/** What clips snap to. */
export const GRIDS = ['bar', 'beat', 'half', 'off'] as const;
export type Grid = (typeof GRIDS)[number];
/** How far a key moves a clip without a grid. */
const NUDGE_MS = 10;

function gridOf(tick: number, grid: Exclude<Grid, 'off'>, timeline: Timeline): { start: number; step: number } {
  const bar = timeline.bar(Math.max(0, tick));
  const { numerator, denominator } = timeline.meter(bar);
  const beat = (PPQ * 4) / denominator;
  return { start: timeline.barStart(bar), step: { bar: beat * numerator, beat, half: beat / 2 }[grid] };
}

/** The nearest line of the grid. */
export function snapTick(tick: number, grid: Grid, timeline: Timeline): number {
  if (grid === 'off') {
    return Math.max(0, tick);
  }
  const { start, step } = gridOf(tick, grid, timeline);
  return Math.max(0, start + Math.round((tick - start) / step) * step);
}

/** The next line of the grid to the left (−1) or right (1). */
export function nextTick(tick: number, direction: -1 | 1, grid: Grid, timeline: Timeline): number {
  if (grid === 'off') {
    return Math.max(0, timeline.tick(timeline.ms(tick) + direction * NUDGE_MS));
  }
  const near = snapTick(tick, grid, timeline);
  if ((near - tick) * direction > 1) {
    return near;
  }
  // a hair to that side, so that the step is the one of the bar it goes into
  const { step } = gridOf(near + direction, grid, timeline);
  return Math.max(0, near + direction * step);
}

/** The bar lines up to a time, at least `gap` seconds apart. */
export function barLines(timeline: Timeline, seconds: number, gap: number): { bar: number; at: number }[] {
  const lines = [];
  let last = -Infinity;
  for (let bar = 0; ; bar++) {
    const at = timeline.ms(timeline.barStart(bar)) / 1000;
    if (at > seconds) {
      return lines;
    }
    if (at - last >= gap) {
      lines.push({ bar, at });
      last = at;
    }
  }
}

/** The waveform of a part of a recording as an SVG path: `columns` wide, from −1 (loudest down) to 1. */
export function wavePath(peaks: Int16Array, offset: number, length: number, columns: number): string {
  const top: string[] = [];
  const bottom: string[] = [];
  for (let x = 0; x < columns; x++) {
    const from = Math.floor((offset + (x / columns) * length) / FRAMES_PER_PEAK);
    const to = Math.max(from + 1, Math.ceil((offset + ((x + 1) / columns) * length) / FRAMES_PER_PEAK));
    let low = 0;
    let high = 0;
    for (let i = from; i < to && i * 2 + 1 < peaks.length; i++) {
      low = Math.min(low, peaks[i * 2]!);
      high = Math.max(high, peaks[i * 2 + 1]!);
    }
    // a thin line in silence
    top.push(`${x} ${(-Math.max(0.01, high / 32767)).toFixed(3)}`);
    bottom.push(`${x} ${Math.max(0.01, -low / 32767).toFixed(3)}`);
  }
  return `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
}
