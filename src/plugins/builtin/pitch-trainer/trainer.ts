/** What can be practised, from easy to hard. */
export const LEVELS = ['note', 'octave', 'interval', 'phrase'] as const;
export type Level = (typeof LEVELS)[number];

/** Who sings or plays: where their notes lie (MIDI, lowest and highest). */
export const RANGES = {
  bass: [40, 64],
  baritone: [45, 69],
  tenor: [48, 72],
  alto: [53, 77],
  soprano: [60, 84],
  instrument: [48, 76],
} as const satisfies Record<string, readonly [number, number]>;
export type RangeId = keyof typeof RANGES;

/** A task: what is played first, what is to be hit (in order), and whether any octave counts. */
export interface Task {
  hear: number[];
  targets: number[];
  anyOctave: boolean;
  /** For an interval: how many semitones from the note heard (up if more than 0). */
  interval?: number;
}

/** Intervals asked for, semitones: second, thirds, fourth, fifth, octave. */
const INTERVALS = [2, 3, 4, 5, 7, 12];
/** Steps of a phrase: within a major scale, small ones mostly – singable. */
const STEPS = [-2, -1, 1, 2, 2, 3, -3, 0];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];

/** Of how many tasks a round is. */
export const ROUND = 10;

/** A new task for a level, in a range. `random` gives 0 … 1. */
export function makeTask(level: Level, range: readonly [number, number], random: () => number = Math.random): Task {
  const [low, high] = range;
  // not right at the edges: a voice is unsure there
  const pick = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
  const inner = (margin: number) => pick(low + margin, high - margin);
  if (level === 'note' || level === 'octave') {
    const note = inner(2);
    return { hear: [note], targets: [note], anyOctave: level === 'octave' };
  }
  if (level === 'interval') {
    const size = INTERVALS[Math.floor(random() * INTERVALS.length)]!;
    const up = random() < 0.6;
    const start = up ? pick(low + 1, high - size - 1) : pick(low + size + 1, high - 1);
    const interval = up ? size : -size;
    return { hear: [start], targets: [start + interval], anyOctave: false, interval };
  }
  // a phrase of three notes in the major scale of its first
  // a scale reaches 11 semitones above its first note
  const tonic = pick(low + 1, high - 12);
  let degree = Math.floor(random() * 5);
  const notes = [tonic + MAJOR[degree]!];
  while (notes.length < 3) {
    degree = Math.max(0, Math.min(MAJOR.length - 1, degree + STEPS[Math.floor(random() * STEPS.length)]!));
    notes.push(tonic + MAJOR[degree]!);
  }
  return { hear: notes, targets: notes, anyOctave: false };
}

/** How far a pitch is from a note (cents, more than 0: too high); with `anyOctave` from the nearest of its octaves. */
export function centsOff(frequency: number, midi: number, anyOctave = false, a4 = 440): number {
  const exact = 69 + 12 * Math.log2(frequency / a4);
  let off = (exact - midi) * 100;
  if (anyOctave) {
    off = ((((off + 600) % 1200) + 1200) % 1200) - 600;
  }
  return off;
}

/** How near is near enough (cents): wider at the start. */
export const toleranceOf = (level: Level): number => (level === 'note' ? 50 : 30);
/** How long a note must hold (seconds), and how long there is to find it. */
export const HOLD_S = 0.6;
export const GIVE_UP_S = 10;

/** Where one target stands: how long it has held, and how long it was tried. */
export interface Attempt {
  held: number;
  tried: number;
  /** The last pitches' distance, for "how far off" when it was missed. */
  last?: number;
}

/**
 * The next moment of an attempt: `cents` is how far off the pitch is now (null: nothing heard), `dt` the time since the
 * one before. A hit once it held long enough; a miss once it took too long.
 */
export function attempt(state: Attempt, cents: number | null, dt: number, tolerance: number): Attempt & { result?: 'hit' | 'miss' } {
  const near = cents !== null && Math.abs(cents) <= tolerance;
  const next = { held: near ? state.held + dt : 0, tried: state.tried + dt, last: cents ?? state.last };
  if (next.held >= HOLD_S) {
    return { ...next, result: 'hit' };
  }
  return next.tried >= GIVE_UP_S ? { ...next, result: 'miss' } : next;
}
