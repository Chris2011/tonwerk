/**
 * Free note lengths (MIDI) into written beats: notes snap to a grid, and each bar is cut where a note starts or
 * ends. Each piece becomes one or more beats (whole down to sixteenth, dotted where it fits); a note that goes on
 * into the next piece is tied there. A piece where nothing sounds is a rest.
 *
 * shortcut: sixteenth grid without triplets – swung or very fast parts look stiffer than they sound; finer grids and
 * tuplets when someone reads such songs in the player.
 */

import type { Articulation } from '@/plugin-api';

/** A note on the timeline (ticks): `pitch` is the MIDI note (or the drum on a drum track). */
export interface TimedNote {
  start: number;
  end: number;
  pitch: number;
  articulation?: Articulation;
}

/** A written beat: `duration` as alphaTab counts it (1 whole, 2 half … 16 sixteenth); `tied` notes go on from before. */
export interface WrittenBeat {
  duration: number;
  dots: number;
  notes: { pitch: number; tied: boolean; articulation?: Articulation }[];
}

/** Lengths in grid steps (sixteenths) and how they are written, longest first. */
const LENGTHS: [steps: number, duration: number, dots: number][] = [
  [16, 1, 0],
  [12, 2, 1],
  [8, 2, 0],
  [6, 4, 1],
  [4, 4, 0],
  [3, 8, 1],
  [2, 8, 0],
  [1, 16, 0],
];

/** Snaps notes to the grid; a note never shrinks to nothing. */
export function snap(notes: readonly TimedNote[], grid: number): TimedNote[] {
  return notes.map(({ start, end, ...note }) => {
    const from = Math.round(start / grid) * grid;
    return { ...note, start: from, end: Math.max(from + grid, Math.round(end / grid) * grid) };
  });
}

/** The beats of one bar `[from, to)` for snapped notes; together they fill the bar exactly. */
export function beatsOfBar(notes: readonly TimedNote[], from: number, to: number, grid: number): WrittenBeat[] {
  const inside = notes.filter((n) => n.start < to && n.end > from);
  const cuts = [...new Set([from, to, ...inside.flatMap((n) => [n.start, n.end]).filter((t) => t > from && t < to)])].sort((a, b) => a - b);
  return cuts.slice(0, -1).flatMap((start, i) => {
    const end = cuts[i + 1]!;
    // One note per pitch: two overlapping notes of the same pitch sound as one; it is new if either starts here.
    const pitches = new Map<number, { before: boolean; articulation?: Articulation }>();
    inside
      .filter((n) => n.start < end && n.end > start)
      .forEach(({ pitch, start: began, articulation }) =>
        pitches.set(pitch, { before: (pitches.get(pitch)?.before ?? true) && began < start, ...(articulation && { articulation }) }),
      );
    let steps = Math.round((end - start) / grid);
    const beats: WrittenBeat[] = [];
    while (steps > 0) {
      const [length, duration, dots] = LENGTHS.find(([s]) => s <= steps)!;
      const first = beats.length === 0;
      beats.push({ duration, dots, notes: [...pitches].map(([pitch, { before, ...how }]) => ({ pitch, tied: !first || before, ...how })) });
      steps -= length;
    }
    return beats;
  });
}
