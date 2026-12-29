import { PPQ, type Articulation, type Note } from '@/plugin-api';

/**
 * Editing notes as they are written on a staff. There is no second copy of them: the sheet is drawn from the notes, on
 * the grid of sixteenths, so a note played freely is found at the place where it is drawn, and only what is edited
 * changes. Ticks count from the first bar line. Nothing shifts: a longer note takes the room of what follows it.
 */
export type Notes = readonly Readonly<Note>[];
/** Where the cursor is, and which note of a chord is meant: all of them without `pitch`. */
export interface Spot {
  tick: number;
  pitch?: number;
}

export const GRID = PPQ / 4;
const WHOLE = PPQ * 4;
const VELOCITY = 96;

export const DURATIONS = [1, 2, 4, 8, 16] as const;
export interface Length {
  duration: number;
  dotted: boolean;
}
export const ticksOf = ({ duration, dotted }: Length) => (WHOLE / duration) * (dotted ? 1.5 : 1);
/** How a length is written; of one that needs a tie, its first note. */
export function lengthOf(ticks: number): Length {
  const all = DURATIONS.flatMap((duration) => (duration === 16 ? [false] : [true, false]).map((dotted) => ({ duration, dotted })));
  return all.find((l) => ticksOf(l) <= ticks) ?? { duration: 16, dotted: false };
}

const snapped = (tick: number) => Math.round(tick / GRID) * GRID;
export const startOf = (n: Readonly<Note>) => snapped(n.tick);
export const endOf = (n: Readonly<Note>) => Math.max(startOf(n) + GRID, snapped(n.tick + n.durationTicks));

/** The notes that begin at the cursor. */
export const chordAt = (notes: Notes, tick: number) => notes.filter((n) => startOf(n) === tick);
/** The note the cursor means, or every one there. */
const meant = (notes: Notes, { tick, pitch }: Spot): Notes => {
  const there = chordAt(notes, tick);
  const one = there.filter((n) => n.pitch === pitch);
  return one.length ? one : there;
};

/** Silence from `from` to `to`: notes that begin there go, one that sounds into it ends there. */
export const clear = (notes: Notes, from: number, to: number): Notes =>
  notes.flatMap((n) => {
    if (startOf(n) >= from) {
      return startOf(n) < to ? [] : [n];
    }
    return [endOf(n) > from ? { ...n, durationTicks: from - n.tick } : n];
  });

/** A note in place of what was there. */
export const put = (notes: Notes, tick: number, pitch: number, ticks: number): Notes => [
  ...clear(notes, tick, tick + ticks),
  { tick, durationTicks: ticks, pitch, velocity: VELOCITY },
];
/** One more note for the chord at the cursor, as long as the others; one that is there already goes. */
export function toggle(notes: Notes, tick: number, pitch: number, ticks: number): Notes {
  const [other] = chordAt(notes, tick);
  if (!other) {
    return put(notes, tick, pitch, ticks);
  }
  const without = notes.filter((n) => startOf(n) !== tick || n.pitch !== pitch);
  return without.length < notes.length ? without : [...notes, { ...other, pitch }];
}
export function setLength(notes: Notes, tick: number, ticks: number): Notes {
  const chord = chordAt(notes, tick);
  return chord.length ? [...clear(notes, tick, tick + ticks), ...chord.map((n) => ({ ...n, tick, durationTicks: ticks }))] : notes;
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

/** On to the end of what is at the cursor – or by one length of silence –, but past no other note. */
export function forward(notes: Notes, tick: number, ticks: number): number {
  const chord = chordAt(notes, tick);
  const end = chord.length ? Math.max(...chord.map(endOf)) : tick + ticks;
  return Math.min(end, ...notes.map(startOf).filter((t) => t > tick));
}
/** Back to the note before, through silence by one length. */
export function back(notes: Notes, tick: number, ticks: number): number {
  const before = notes.filter((n) => startOf(n) < tick);
  if (!before.length) {
    return Math.max(0, tick - ticks);
  }
  const last = Math.max(...before.map(startOf));
  const end = Math.max(...before.map(endOf));
  return end < tick ? Math.max(end, tick - ticks) : last;
}

/** The bar from `from` to `to` once more after itself; what followed moves on. */
export function repeatBar(notes: Notes, from: number, to: number): Notes {
  const later = notes.map((n) => (startOf(n) >= to ? { ...n, tick: n.tick + to - from } : n));
  return [...later, ...notes.filter((n) => startOf(n) >= from && startOf(n) < to).map((n) => ({ ...n, tick: n.tick + to - from }))];
}
/** Without that bar; what followed moves up. */
export const removeBar = (notes: Notes, from: number, to: number): Notes =>
  clear(notes, from, to).map((n) => (startOf(n) >= to ? { ...n, tick: n.tick - (to - from) } : n));
