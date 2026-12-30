import { DYNAMICS, PPQ, snap, writtenLevels, type Articulation, type Note } from '@/plugin-api';

/**
 * Editing notes as they are written on a staff. There is no second copy of them: the sheet is drawn from the notes, on
 * the grid of sixteenths and triplets, so a note played freely is found at the place where it is drawn, and only what is edited
 * changes. Ticks count from the first bar line. Nothing shifts: a longer note takes the room of what follows it.
 */
export type Notes = readonly Readonly<Note>[];
/** Where the cursor is, and which note of a chord is meant: all of them without `pitch`. */
export interface Spot {
  tick: number;
  pitch?: number;
}

export const GRID = PPQ / 4;
/** An eighth of a triplet. */
const THIRD = PPQ / 3;
/** A sixteenth of one. */
const SIXTH = PPQ / 6;
const WHOLE = PPQ * 4;
/** Neither soft nor loud: mf. */
const VELOCITY = DYNAMICS[4]!.velocity;

export const DURATIONS = [1, 2, 4, 8, 16] as const;
export interface Length {
  duration: number;
  dotted: boolean;
  triplet?: boolean;
}
export const ticksOf = ({ duration, dotted, triplet }: Length) => (WHOLE / duration) * (dotted ? 1.5 : triplet ? 2 / 3 : 1);
/** What can be one of three. */
export const THREES: readonly number[] = [4, 8, 16];
/** What there is on this staff: no dotted sixteenth, only quarters, eighths and sixteenths as triplets, never both. */
export function possible({ duration, dotted, triplet }: Length): Length {
  const three = !!triplet && THREES.includes(duration);
  return { duration, dotted: dotted && !three && duration !== 16, ...(three && { triplet: true }) };
}
/** How a length is written; of one that needs a tie, its first note. */
export function lengthOf(ticks: number): Length {
  if (ticks % GRID) {
    return { duration: ticks < THIRD ? 16 : ticks < 2 * THIRD ? 8 : 4, dotted: false, triplet: true };
  }
  const all = DURATIONS.flatMap((duration) => (duration === 16 ? [false] : [true, false]).map((dotted) => ({ duration, dotted })));
  return all.find((l) => ticksOf(l) <= ticks) ?? { duration: 16, dotted: false };
}

type Place = (n: Readonly<Note>) => number;
const places = new WeakMap<Notes, { startOf: Place; endOf: Place }>();
/** Where each of these notes is drawn: its neighbours decide whether it is one of a triplet. */
export function drawn(notes: Notes): { startOf: Place; endOf: Place } {
  const known = places.get(notes);
  if (known) {
    return known;
  }
  const at = snap(
    notes.map((n) => ({ start: n.tick, end: n.tick + n.durationTicks, pitch: n.pitch })),
    GRID,
  );
  const found = new Map(notes.map((n, i) => [n, at[i]!]));
  const made = { startOf: (n: Readonly<Note>) => found.get(n)!.start, endOf: (n: Readonly<Note>) => found.get(n)!.end };
  places.set(notes, made);
  return made;
}

/** The notes that begin at the cursor. */
export function chordAt(notes: Notes, tick: number): Notes {
  const { startOf } = drawn(notes);
  return notes.filter((n) => startOf(n) === tick);
}
/** The note the cursor means, or every one there. */
const meant = (notes: Notes, { tick, pitch }: Spot): Notes => {
  const there = chordAt(notes, tick);
  const one = there.filter((n) => n.pitch === pitch);
  return one.length ? one : there;
};

/** Silence from `from` to `to`: notes that begin there go, one that sounds into it ends there. */
export function clear(notes: Notes, from: number, to: number): Notes {
  const { startOf, endOf } = drawn(notes);
  return notes.flatMap((n) => {
    if (startOf(n) >= from) {
      return startOf(n) < to ? [] : [n];
    }
    return [endOf(n) > from ? { ...n, durationTicks: from - n.tick } : n];
  });
}
/** Whether a length is one of three in an eighth: a sixteenth, or an eighth beside one. */
const inEighth = (tick: number, ticks: number) => ticks === SIXTH || (ticks === THIRD && tick % THIRD !== 0 && tick % GRID !== 0);
/** Beside a note of a triplet, nothing but others of it can stand in the same beat – of one of sixteenths, in the same eighth. */
function beside(rest: Notes, tick: number, ticks: number): Notes {
  if (ticks % GRID === 0) {
    return rest;
  }
  const { startOf } = drawn(rest);
  const span = inEighth(tick, ticks) ? PPQ / 2 : PPQ;
  const until = Math.ceil((tick + ticks) / span) * span;
  const later = (n: Readonly<Note>) => startOf(n) >= tick && startOf(n) < until;
  const place = span < PPQ || rest.some((n) => later(n) && startOf(n) % GRID && startOf(n) % THIRD) ? SIXTH : THIRD;
  return rest.filter((n) => !later(n) || startOf(n) % place === 0);
}
const room = (notes: Notes, tick: number, ticks: number) => beside(clear(notes, tick, tick + ticks), tick, ticks);
/** Whether such a length can be written there: a triplet only from a beat on, in thirds; one of sixteenths from an eighth on. */
export const fits = (tick: number, ticks: number) =>
  ticks % GRID === 0 || (inEighth(tick, ticks) ? tick % SIXTH === 0 && (tick % (PPQ / 2)) + ticks <= PPQ / 2 : tick % THIRD === 0);
/** Going by `ticks`: a place that is neither on the grid nor in such a triplet moves on to the next beat. */
export function settle(tick: number, ticks: number, round = Math.ceil): number {
  const place = ticks === SIXTH ? SIXTH : THIRD;
  return tick % GRID && tick % place ? round(tick / (place * 3)) * place * 3 : tick;
}

/** A note in place of what was there. */
export const put = (notes: Notes, tick: number, pitch: number, ticks: number, velocity = velocityAt(notes, tick)): Notes => [
  ...room(notes, tick, ticks),
  { tick, durationTicks: ticks, pitch, velocity },
];
/** One more note for the chord at the cursor, as long as the others; one that is there already goes. */
export function toggle(notes: Notes, tick: number, pitch: number, ticks: number, velocity?: number): Notes {
  const { startOf } = drawn(notes);
  const [other] = chordAt(notes, tick);
  if (!other) {
    return put(notes, tick, pitch, ticks, velocity);
  }
  const without = notes.filter((n) => startOf(n) !== tick || n.pitch !== pitch);
  return without.length < notes.length ? without : [...notes, { ...other, pitch }];
}
/** One more drum: a hit ends nothing and takes no room. */
export const hit = (notes: Notes, tick: number, pitch: number, ticks: number, velocity = velocityAt(notes, tick)): Notes =>
  chordAt(notes, tick).some((n) => n.pitch === pitch)
    ? notes
    : [...beside(notes, tick, ticks), { tick, durationTicks: ticks, pitch, velocity }];
/** On or back by one length, but past no hit. */
export function step(notes: Notes, tick: number, ticks: number): number {
  const starts = notes.map(drawn(notes).startOf);
  return ticks > 0
    ? Math.min(settle(tick + ticks, ticks), ...starts.filter((t) => t > tick))
    : Math.max(0, settle(tick + ticks, -ticks, Math.floor), ...starts.filter((t) => t < tick));
}
export function setLength(notes: Notes, tick: number, ticks: number): Notes {
  const chord = chordAt(notes, tick);
  return chord.length ? [...room(notes, tick, ticks), ...chord.map((n) => ({ ...n, tick, durationTicks: ticks }))] : notes;
}
export function remove(notes: Notes, spot: Spot): Notes {
  const gone = meant(notes, spot);
  return notes.filter((n) => !gone.includes(n));
}
/** Higher or lower by semitones; undefined where there is no such note, or another one has the place. */
export function transpose(notes: Notes, spot: Spot, by: number): Notes | undefined {
  const moved = meant(notes, spot);
  const others = chordAt(notes, spot.tick).filter((n) => !moved.includes(n));
  const free = ({ pitch }: Readonly<Note>) => pitch + by >= 0 && pitch + by <= 127 && !others.some((n) => n.pitch === pitch + by);
  return moved.length && moved.every(free) ? notes.map((n) => (moved.includes(n) ? { ...n, pitch: n.pitch + by } : n)) : undefined;
}
/** Played so, or no longer. */
export function articulate(notes: Notes, spot: Spot, articulation: Articulation): Notes {
  const chosen = meant(notes, spot);
  const off = chosen.every((n) => n.articulation === articulation);
  return notes.map((n) => {
    if (!chosen.includes(n)) {
      return n;
    }
    const { articulation: _before, ...plain } = n;
    return off ? plain : { ...plain, articulation };
  });
}

const loudest = (notes: Notes) => Math.max(...notes.map((n) => n.velocity));
/** How hard a note there is played: as the ones that are there, or as the last before. */
export function velocityAt(notes: Notes, tick: number): number {
  const { startOf } = drawn(notes);
  const before = notes.filter((n) => startOf(n) <= tick);
  return before.length ? loudest(chordAt(notes, Math.max(...before.map(startOf)))) : VELOCITY;
}
/** From the cursor on as loud as this (an index of `DYNAMICS`), up to where another level is written. */
export function setLevel(notes: Notes, tick: number, level: number): Notes {
  const { startOf } = drawn(notes);
  const starts = [...new Set(notes.map(startOf))].filter((t) => t >= tick).sort((a, b) => a - b);
  const written = writtenLevels(starts.map((t) => loudest(chordAt(notes, t))));
  const until = starts[written.findIndex((l, i) => i > 0 && l !== undefined && l !== written[i - 1])] ?? Infinity;
  const { velocity } = DYNAMICS[level]!;
  return notes.map((n) => (startOf(n) >= tick && startOf(n) < until ? { ...n, velocity } : n));
}

/** On to the end of what is at the cursor – or by one length of silence –, but past no other note. */
export function forward(notes: Notes, tick: number, ticks: number): number {
  const { startOf, endOf } = drawn(notes);
  const chord = chordAt(notes, tick);
  const end = chord.length ? Math.max(...chord.map(endOf)) : settle(tick + ticks, ticks);
  return Math.min(end, ...notes.map(startOf).filter((t) => t > tick));
}
/** Back to the note before, through silence by one length. */
export function back(notes: Notes, tick: number, ticks: number): number {
  const { startOf, endOf } = drawn(notes);
  const before = notes.filter((n) => startOf(n) < tick);
  const near = settle(tick - ticks, ticks, Math.floor);
  if (!before.length) {
    return Math.max(0, near);
  }
  const last = Math.max(...before.map(startOf));
  const end = Math.max(...before.map(endOf));
  return end < tick ? Math.max(end, near) : last;
}

/** The bar from `from` to `to` once more after itself; what followed moves on. */
export function repeatBar(notes: Notes, from: number, to: number): Notes {
  const { startOf } = drawn(notes);
  const later = notes.map((n) => (startOf(n) >= to ? { ...n, tick: n.tick + to - from } : n));
  return [...later, ...notes.filter((n) => startOf(n) >= from && startOf(n) < to).map((n) => ({ ...n, tick: n.tick + to - from }))];
}
/** Without that bar; what followed moves up. */
export function removeBar(notes: Notes, from: number, to: number): Notes {
  const rest = clear(notes, from, to);
  const { startOf } = drawn(rest);
  return rest.map((n) => (startOf(n) >= to ? { ...n, tick: n.tick - (to - from) } : n));
}
