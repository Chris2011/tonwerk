/**
 * Free note lengths (MIDI) into written beats: notes snap to a grid, and each bar is cut where a note starts or
 * ends. Each piece becomes one or more beats (whole down to sixteenth, dotted where it fits); a note that goes on
 * into the next piece is tied there. A piece where nothing sounds is a rest.
 *
 * A quarter whose notes begin on thirds is a triplet – three eighths, or with its neighbour three quarters. An eighth can
 * be one too: three sixteenths.
 *
 * shortcut: nothing shorter than a sixteenth of a triplet – very fast parts look stiffer than they sound; finer grids when
 * someone reads such songs in the player. Quarters are counted from tick 0, so after an odd number of eighths (7/8)
 * triplets of eighths on the beat snap to sixteenths.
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

const off = (tick: number, step: number) => Math.abs(tick - Math.round(tick / step) * step);
const sum = (ticks: readonly number[], step: number) => ticks.reduce((all, tick) => all + off(tick, step), 0);

/**
 * The steps the notes of each eighth keep to, in ticks: sixteenths (the grid), thirds of the quarter, or sixths of it.
 * Thirds: they begin nearer to those than to sixteenths, or end exactly on one. Sixths are finer, so any notes come near to
 * them – they count only where a note was written exactly on one, or where both places inside an eighth were played.
 */
function stepsOf(notes: readonly TimedNote[], grid: number): (tick: number) => number {
  const [quarter, eighth, third, sixth] = [grid * 4, grid * 2, (grid * 4) / 3, (grid * 2) / 3];
  const exact = (tick: number, step: number) => off(tick, step) <= grid * EXACT;
  /** On a sixth that is no other place. */
  const odd = (tick: number) => exact(tick, sixth) && !exact(tick, third) && !exact(tick, grid);
  const quarters = new Map<number, { starts: number[]; ends: number[]; places: number[] }>();
  const at = (tick: number) => {
    const index = Math.floor(tick / quarter);
    return quarters.get(index) ?? quarters.set(index, { starts: [], ends: [], places: [] }).get(index)!;
  };
  for (const { start, end } of notes) {
    at(start).starts.push(start);
    at(end).ends.push(end);
    // where a note played freely ends is chance
    at(start).places.push(start);
    if (exact(start, sixth) || exact(start, grid)) {
      at(end).places.push(end);
    }
  }
  const steps = new Map<number, number>();
  for (const [index, { starts, ends, places }] of quarters) {
    const [thirds, sixteenths] = [sum(starts, third), sum(starts, grid)];
    const triplet = thirds < sixteenths || (thirds <= sixteenths && ends.some((t) => exact(t, third) && !exact(t, grid)));
    const middle = index * quarter + eighth;
    const begun = (step: number) => new Set(starts.map((t) => Math.round((t - index * quarter) / step)));
    // three eighths, each played short: where they end says nothing
    const three = triplet && [0, 1, 2].every((n) => begun(third).has(n)) && !starts.some(odd);
    const written =
      !three &&
      (places.some(odd) ||
        (triplet ? places.some((t) => Math.abs(t - middle) <= grid * EXACT) : starts.some((t) => exact(t, third) && !exact(t, grid))));
    for (const half of [index * 2, index * 2 + 1]) {
      const inside = (t: number) => Math.floor(t / eighth) === half;
      const own = starts.filter(inside);
      const all = places.filter((t) => inside(t) && (own.includes(t) || exact(t, sixth)));
      const nearer = sum(all, sixth) < sum(all, grid);
      const run = [1, 2].every((n) => own.some((t) => Math.round((t - half * eighth) / sixth) === n));
      steps.set(half, nearer && (written || run) ? sixth : triplet && !written ? third : grid);
    }
  }
  return (tick) => steps.get(Math.floor(tick / eighth)) ?? grid;
}

/** Snaps notes to the grid, or to the steps of a triplet where there is one; a note never shrinks to nothing. */
export function snap(notes: readonly TimedNote[], grid: number): TimedNote[] {
  const stepAt = stepsOf(notes, grid);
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
  const [quarter, eighth, sixth] = [grid * 4, grid * 2, (grid * 2) / 3];
  const startOf = (tick: number, length: number) => Math.floor(tick / length) * length;
  const holds = (tick: number, length: number) => startOf(tick, length) >= from && startOf(tick, length) + length <= to;
  // where the bar line cuts through both, it cannot be written
  const place = (tick: number) => (tick % grid && !holds(tick, quarter) && !holds(tick, eighth) ? Math.round(tick / grid) * grid : tick);
  const inside = notes.map((n) => ({ ...n, start: place(n.start), end: place(n.end) })).filter((n) => n.start < to && n.end > from);
  const cuts = new Set([from, to, ...inside.flatMap((n) => [n.start, n.end]).filter((t) => t > from && t < to)]);

  /** Where a triplet begins and ends: a quarter, two of them, or an eighth. */
  const triplets: { start: number; end: number }[] = [];
  for (const start of [...new Set([...cuts].filter((t) => t % grid).map((t) => startOf(t, quarter)))].sort((a, b) => a - b)) {
    if (triplets.some((t) => start < t.end)) {
      continue;
    }
    const end = start + quarter * 2;
    const third = (quarter * 2) / 3;
    const within = [...cuts].filter((t) => t > start && t < end);
    if ((start - from) % (quarter * 2) === 0 && end <= to && within.length === 2 && within.every((t) => (t - start) % third === 0)) {
      triplets.push({ start, end });
      continue;
    }
    const inner = within.filter((t) => t < start + quarter);
    const middle = start + eighth;
    const across = inner.every((t) => t % (sixth * 2) === 0) || inside.some((n) => n.start < middle && n.end > middle);
    if (across && holds(start, quarter) && !inner.includes(middle) && inner.every((t) => t % sixth === 0)) {
      triplets.push({ start, end: start + quarter });
      continue;
    }
    for (const half of [start, middle]) {
      if (inner.some((t) => t % grid && startOf(t, eighth) === half)) {
        triplets.push({ start: half, end: half + eighth });
      }
    }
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
    // in a triplet two thirds of a sixteenth look like one
    const triplet = triplets.some((t) => start >= t.start && start < t.end);
    let steps = Math.round((end - start) / (triplet ? sixth : grid));
    const beats: WrittenBeat[] = [];
    while (steps > 0) {
      const [length, duration, dots] = LENGTHS.find(([s]) => s <= steps)!;
      beats.push({ duration, dots, ...(triplet && { tuplet: [3, 2] }), notes: written(beats.length === 0) });
      steps -= length;
    }
    return beats;
  });
}
