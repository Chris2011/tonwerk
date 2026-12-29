/**
 * Free note lengths (MIDI) into written beats: notes snap to a grid, and each bar is cut where a note starts or
 * ends. Each piece becomes one or more beats (whole down to sixteenth, dotted where it fits); a note that goes on
 * into the next piece is tied there. A piece where nothing sounds is a rest.
 *
 * A quarter whose notes begin on thirds is a triplet – three eighths, or with its neighbour three quarters.
 *
 * shortcut: nothing shorter than a sixteenth or an eighth of a triplet – very fast parts look stiffer than they sound;
 * finer grids when someone reads such songs in the player. Quarters are counted from tick 0, so after an odd number of
 * eighths (7/8) triplets on the beat snap to sixteenths.
 */

import type { Articulation } from './types';

/** A note on the timeline (ticks): `pitch` is the MIDI note (or the drum on a drum track). */
export interface TimedNote {
  start: number;
  end: number;
  pitch: number;
  articulation?: Articulation;
  velocity?: number;
}

/** A written beat: `duration` as alphaTab counts it (1 whole, 2 half … 16 sixteenth); `tied` notes go on from before. */
export interface WrittenBeat {
  duration: number;
  dots: number;
  /** Three in the time of two. */
  tuplet?: [notes: number, time: number];
  notes: { pitch: number; tied: boolean; articulation?: Articulation; velocity?: number }[];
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

/** Notes further off than this (in parts of the grid) do not end on a third by intention. */
const EXACT = 1 / 80;

/** Which quarters are triplets: their notes begin nearer to thirds than to sixteenths – or end exactly on one. */
function tripletQuarters(notes: readonly TimedNote[], grid: number): Set<number> {
  const [quarter, third] = [grid * 4, (grid * 4) / 3];
  const off = (tick: number, step: number) => Math.abs(tick - Math.round(tick / step) * step);
  const quarters = new Map<number, { thirds: number; sixteenths: number; ends: boolean }>();
  const at = (tick: number) => {
    const index = Math.floor(tick / quarter);
    return quarters.get(index) ?? quarters.set(index, { thirds: 0, sixteenths: 0, ends: false }).get(index)!;
  };
  for (const { start, end } of notes) {
    const q = at(start);
    q.thirds += off(start, third);
    q.sixteenths += off(start, grid);
    if (off(end, third) <= grid * EXACT && off(end, grid) > grid * EXACT) {
      at(end).ends = true;
    }
  }
  return new Set([...quarters].filter(([, q]) => q.thirds < q.sixteenths || (q.ends && q.thirds <= q.sixteenths)).map(([index]) => index));
}

/** Snaps notes to the grid, or to thirds in the quarters that are triplets; a note never shrinks to nothing. */
export function snap(notes: readonly TimedNote[], grid: number): TimedNote[] {
  const triplets = tripletQuarters(notes, grid);
  const stepAt = (tick: number) => (triplets.has(Math.floor(tick / (grid * 4))) ? (grid * 4) / 3 : grid);
  const place = (tick: number) => Math.round(tick / stepAt(tick)) * stepAt(tick);
  return notes.map(({ start, end, ...note }) => {
    const from = place(start);
    return { ...note, start: from, end: Math.max(from + stepAt(from), place(end)) };
  });
}

/**
 * Drums ring as they like: a snapped hit is written until the next one of any drum, or as long as it was given, but at
 * least to the end of its quarter – so there are no ties and no small rests.
 */
export function asHits(notes: readonly TimedNote[], grid: number): TimedNote[] {
  const quarter = grid * 4;
  const starts = [...new Set(notes.map((n) => n.start))].sort((a, b) => a - b);
  const next = new Map(starts.map((start, i) => [start, starts[i + 1] ?? Infinity]));
  return notes.map((n) => {
    const beat = (Math.floor(n.start / quarter) + 1) * quarter;
    return { ...n, end: Math.min(next.get(n.start)!, Math.max(beat, Math.floor(n.end / quarter) * quarter)) };
  });
}

/** The beats of one bar `[from, to)` for snapped notes; together they fill the bar exactly. */
export function beatsOfBar(notes: readonly TimedNote[], from: number, to: number, grid: number): WrittenBeat[] {
  const quarter = grid * 4;
  const quarterOf = (tick: number) => Math.floor(tick / quarter) * quarter;
  // a third in a quarter the bar line cuts cannot be written
  const place = (tick: number) =>
    tick % grid && (quarterOf(tick) < from || quarterOf(tick) + quarter > to) ? Math.round(tick / grid) * grid : tick;
  const inside = notes.map((n) => ({ ...n, start: place(n.start), end: place(n.end) })).filter((n) => n.start < to && n.end > from);
  const cuts = new Set([from, to, ...inside.flatMap((n) => [n.start, n.end]).filter((t) => t > from && t < to)]);

  /** Where a triplet begins, and the third it is counted in: of a quarter, or of two. */
  const triplets: { start: number; end: number; third: number }[] = [];
  for (const start of [...new Set([...cuts].filter((t) => t % grid).map(quarterOf))].sort((a, b) => a - b)) {
    if (triplets.some((t) => start < t.end)) {
      continue;
    }
    const end = start + quarter * 2;
    const third = (quarter * 2) / 3;
    const within = [...cuts].filter((t) => t > start && t < end);
    const two = (start - from) % (quarter * 2) === 0 && end <= to && within.length === 2 && within.every((t) => (t - start) % third === 0);
    triplets.push(two ? { start, end, third } : { start, end: start + quarter, third: quarter / 3 });
  }
  triplets.forEach(({ start, end }) => cuts.add(start).add(end));

  const places = [...cuts].sort((a, b) => a - b);
  return places.slice(0, -1).flatMap((start, i) => {
    const end = places[i + 1]!;
    // One note per pitch: two overlapping notes of the same pitch sound as one; it is new if either starts here.
    const pitches = new Map<number, { before: boolean; articulation?: Articulation; velocity?: number }>();
    inside
      .filter((n) => n.start < end && n.end > start)
      .forEach(({ pitch, start: began, articulation, velocity }) =>
        pitches.set(pitch, {
          before: (pitches.get(pitch)?.before ?? true) && began < start,
          ...(articulation && { articulation }),
          ...(velocity && { velocity }),
        }),
      );
    const written = (first: boolean) => [...pitches].map(([pitch, { before, ...how }]) => ({ pitch, tied: !first || before, ...how }));
    const triplet = triplets.find((t) => start >= t.start && start < t.end);
    if (triplet) {
      // a third of a quarter is written as an eighth, two of them as a quarter
      const duration = (quarter * 4 * 2) / 3 / (end - start);
      return [{ duration, dots: 0, tuplet: [3, 2], notes: written(true) }];
    }
    let steps = Math.round((end - start) / grid);
    const beats: WrittenBeat[] = [];
    while (steps > 0) {
      const [length, duration, dots] = LENGTHS.find(([s]) => s <= steps)!;
      beats.push({ duration, dots, notes: written(beats.length === 0) });
      steps -= length;
    }
    return beats;
  });
}
