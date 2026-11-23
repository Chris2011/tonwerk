import { ALL_TRIADS, chordPitchClasses, type Chord } from '@/theory/chords';
import { createFft } from './fft';

/**
 * Chord recognition by chroma: the spectrum folded onto the 12 pitch classes, compared with the pitch-class
 * pattern of every major and minor triad. Robust to voicing and octave – an open E minor and a barre E minor
 * look alike. Pure functions; the chroma part runs in the audio worklet too, so it allocates once.
 */

/** Frequencies outside this range say little about the chord (rumble, hiss, high overtones). */
const MIN_HZ = 70;
const MAX_HZ = 2000;

/** Returns a function that turns a block of `size` samples into a 12-value chroma, normalised to sum 1. */
export function createChroma(size: number, sampleRate: number) {
  const fft = createFft(size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  // Pitch class of each FFT bin in range, −1 outside it.
  const classOf = Int8Array.from({ length: size / 2 }, (_, bin) => {
    const hz = (bin * sampleRate) / size;
    return hz < MIN_HZ || hz > MAX_HZ ? -1 : ((Math.round(69 + 12 * Math.log2(hz / 440)) % 12) + 12) % 12;
  });
  const chroma = new Float64Array(12);

  return function compute(samples: ArrayLike<number>): Float64Array {
    for (let i = 0; i < size; i++) {
      re[i] = (samples[i] ?? 0) * window[i]!;
      im[i] = 0;
    }
    fft(re, im);
    chroma.fill(0);
    for (let bin = 1; bin < size / 2; bin++) {
      const pc = classOf[bin]!;
      if (pc >= 0) {
        // Magnitude, not power: one loud partial should not outweigh the others.
        chroma[pc]! += Math.sqrt(re[bin]! * re[bin]! + im[bin]! * im[bin]!);
      }
    }
    const sum = chroma.reduce((a, b) => a + b, 0);
    if (sum > 0) {
      chroma.forEach((v, i) => (chroma[i] = v / sum));
    }
    return chroma;
  };
}

export interface ChordGuess extends Chord {
  /** Cosine similarity with the chord's pattern, 0 … 1. */
  score: number;
}

/** A guess needs at least this similarity; noise and single notes stay below it. */
export const MIN_CHORD_SCORE = 0.8;

/** The triad whose pattern matches the chroma best, or null when none matches well. */
export function recognizeChord(chroma: ArrayLike<number>): ChordGuess | null {
  const norm = Math.sqrt(Array.from(chroma).reduce((s, v) => s + v * v, 0));
  if (norm === 0) {
    return null;
  }
  let best: ChordGuess | null = null;
  for (const chord of ALL_TRIADS) {
    const classes = chordPitchClasses(chord);
    const dot = classes.reduce((s, pc) => s + chroma[pc]!, 0);
    const score = dot / (norm * Math.sqrt(classes.length));
    if (!best || score > best.score) {
      best = { ...chord, score };
    }
  }
  return best && best.score >= MIN_CHORD_SCORE ? best : null;
}

/** A chord counts once it wins this many analyses in a row; strumming noise in between does not. */
export class ChordTracker {
  private last: string | null = null;
  private run = 0;
  current: ChordGuess | null = null;

  constructor(private readonly needed = 3) {}

  push(guess: ChordGuess | null): ChordGuess | null {
    const key = guess ? `${guess.root}-${guess.quality}` : null;
    this.run = key !== null && key === this.last ? this.run + 1 : 1;
    this.last = key;
    if (key === null) {
      this.current = null;
    } else if (this.run >= this.needed) {
      this.current = guess;
    }
    return this.current;
  }
}
