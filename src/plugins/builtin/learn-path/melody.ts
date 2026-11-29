import type { Random } from './random';

/**
 * Melodies of our own, from rules (MASTERPLAN "procedural lessons") – no third-party material. In a major key and a
 * range: it starts on the tonic, the third or the fifth, moves mostly by step, a leap bigger than a third is followed
 * by a step back the other way, and it ends on the tonic, reached by step from the second or the seventh degree.
 * The range should hold a tonic; the melody keeps within three steps of one.
 */
export interface MelodyRequest {
  /** Pitch class of the tonic (0 = C). */
  tonic: number;
  /** Lowest and highest MIDI note; the range should hold at least one tonic. */
  from: number;
  to: number;
  /** Number of notes, at least 3. */
  length: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Moves in scale steps and how often they come: mostly steps, some thirds, now and then a fourth or a fifth. */
const MOVES: [steps: number, weight: number][] = [
  [1, 6],
  [2, 2],
  [3, 1],
  [4, 1],
];

const weighted = (random: Random) => {
  const total = MOVES.reduce((sum, [, w]) => sum + w, 0);
  let roll = random.next() * total;
  return MOVES.find(([, w]) => (roll -= w) < 0)![0];
};

export function melody({ tonic, from, to, length }: MelodyRequest, random: Random): number[] {
  // the key's notes in the range, low to high: the melody moves by index in this list
  const scale = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter((m) => MAJOR.includes((m - tonic + 120) % 12));
  const tonics = scale.flatMap((m, i) => ((m - tonic) % 12 === 0 ? [i] : []));
  // the melody stays within three steps of a tonic, so it can always end on one by step or third
  const low = Math.max(0, tonics[0]! - 3);
  const high = Math.min(scale.length - 1, tonics.at(-1)! + 3);
  const middle = (low + high) / 2;
  // start on the tonic, third or fifth nearest the middle
  const starts = scale.flatMap((m, i) => ([0, 4, 7].includes((m - tonic + 120) % 12) && i >= low && i <= high ? [i] : []));
  const nearest = [...starts].sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle)).slice(0, 3);
  let at = random.pick(nearest);
  const notes = [at];
  let resolve = 0; // after a leap: the direction the next step must take

  // the body: all but the last two notes
  while (notes.length < length - 2) {
    // a leap is resolved by a step; the last move before the ending is a step too, so nothing is left hanging
    let steps = resolve || notes.length === length - 3 ? 1 : weighted(random);
    let direction = resolve || random.pick([1, -1]);
    const fits = (n: number) => at + n >= low && at + n <= high;
    if (!fits(steps * direction)) {
      direction = -direction;
    }
    // a narrow range: a leap that fits nowhere becomes a step
    if (!fits(steps * direction)) {
      steps = 1;
      direction = fits(direction) ? direction : -direction;
    }
    at += steps * direction;
    resolve = steps > 2 ? -direction : 0;
    notes.push(at);
  }

  // the end: the tonic nearest to where the melody is, approached by step from above (2nd) or below (7th). Far from it,
  // the approach comes from the other side, so the leap to it is answered by the step back to the tonic.
  const end = [...tonics].sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]!;
  const sides = [end + 1, end - 1].filter((i) => i >= 0 && i < scale.length);
  const far = sides.filter((i) => Math.sign(i - end) === Math.sign(end - at));
  const approach = Math.abs(at - end) > 1 && far.length ? far[0]! : random.pick(sides);
  notes.push(approach, end);
  return notes.map((i) => scale[i]!);
}
