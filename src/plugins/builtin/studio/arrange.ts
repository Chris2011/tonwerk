import { snapTick, type Grid, type Timeline } from '@/plugin-api';

/** Pixels a second. */
export const ZOOMS = [5, 10, 20, 40, 80, 160, 320] as const;
/** Height of a track and of the ruler above, width of a track's head (pixels). */
export const LANE = 72;
export const RULER = 28;
/** Height of the row of song parts under the ruler. */
export const PARTS = 28;
/** Height of the row of chords under that. */
export const CHORDS = 28;
export const HEAD = 148;

/** What can change of a clip's shape. */
export interface Shape {
  startTick: number;
  offsetSamples: number;
  lengthSamples: number;
  fadeInSamples: number;
  fadeOutSamples: number;
}
/** What is taken hold of: an edge, to trim, or the top of a fade. */
export type Edge = 'start' | 'end' | 'fadeIn' | 'fadeOut';
/** A clip is never shorter (seconds). */
const MIN_S = 0.02;

/**
 * A clip with one of its edges moved by `seconds` (to the right if more than 0). Its audio stays where it was in the
 * song; the edges of a trim snap to the grid, fades do not.
 */
export function reshape(
  shape: Shape,
  edge: Edge,
  seconds: number,
  { rate, frames, grid, timeline }: { rate: number; frames: number; grid: Grid; timeline: Timeline },
): Shape {
  const { startTick, offsetSamples: offset, lengthSamples: length, fadeInSamples: fadeIn, fadeOutSamples: fadeOut } = shape;
  const start = timeline.ms(startTick) / 1000;
  const shortest = Math.min(length, Math.round(MIN_S * rate));
  const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
  /** Samples from the clip's start to a time, snapped. */
  const toGrid = (at: number) =>
    Math.round((timeline.ms(snapTick(timeline.tick(Math.max(0, at) * 1000), grid, timeline)) / 1000 - start) * rate);
  let next = { ...shape };
  if (edge === 'start') {
    const by = clamp(toGrid(start + seconds), -offset, length - shortest);
    next = { ...next, startTick: timeline.tick((start + by / rate) * 1000), offsetSamples: offset + by, lengthSamples: length - by };
  } else if (edge === 'end') {
    next.lengthSamples = clamp(toGrid(start + length / rate + seconds), shortest, frames - offset);
  } else if (edge === 'fadeIn') {
    next.fadeInSamples = clamp(fadeIn + Math.round(seconds * rate), 0, length - fadeOut);
  } else {
    next.fadeOutSamples = clamp(fadeOut - Math.round(seconds * rate), 0, length - fadeIn);
  }
  // a trim leaves the fades as long as they were, as far as they still fit
  next.fadeInSamples = Math.min(next.fadeInSamples, next.lengthSamples);
  next.fadeOutSamples = Math.min(next.fadeOutSamples, next.lengthSamples - next.fadeInSamples);
  return next;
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
