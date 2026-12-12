import type { Timeline } from './timeline';
import { PPQ } from './types';

/** What clips and notes snap to: bars, beats, half and quarter beats, or nothing. */
export const GRIDS = ['bar', 'beat', 'half', 'quarter', 'off'] as const;
export type Grid = (typeof GRIDS)[number];
/** How far a key moves a clip without a grid. */
const NUDGE_MS = 10;

function gridOf(tick: number, grid: Exclude<Grid, 'off'>, timeline: Timeline): { start: number; step: number } {
  const bar = timeline.bar(Math.max(0, tick));
  const { numerator, denominator } = timeline.meter(bar);
  const beat = (PPQ * 4) / denominator;
  return { start: timeline.barStart(bar), step: { bar: beat * numerator, beat, half: beat / 2, quarter: beat / 4 }[grid] };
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
