/**
 * Notes and frequencies in twelve-tone equal temperament. Notes are MIDI numbers (A4 = 69, middle C = C4 = 60);
 * names use sharps and scientific pitch notation ("E2", "F#3"). Pure functions, no state.
 */

/** Default concert pitch: A4 in Hz. */
export const DEFAULT_A4 = 440;
const A4_MIDI = 69;

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
export type NoteName = (typeof NOTE_NAMES)[number];

const LETTER_STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiToFrequency(midi: number, a4 = DEFAULT_A4): number {
  return a4 * 2 ** ((midi - A4_MIDI) / 12);
}

/** Fractional MIDI number of a frequency, e.g. 69.5 is a quarter tone above A4. */
export function frequencyToMidi(frequency: number, a4 = DEFAULT_A4): number {
  return A4_MIDI + 12 * Math.log2(frequency / a4);
}

/** Distance from `reference` to `frequency` in cents (100 cents = one semitone); positive = sharp. */
export function centsBetween(frequency: number, reference: number): number {
  return 1200 * Math.log2(frequency / reference);
}

/** Pitch class (0 = C … 11 = B) and octave of a MIDI note. */
export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function octave(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

/** "E2", "F#3" … */
export function noteName(midi: number): string {
  return `${NOTE_NAMES[pitchClass(midi)]}${octave(midi)}`;
}

/** Parses "E2", "F#3", "Bb1", "eb4" into a MIDI number; undefined when it is not a note. */
export function parseNote(text: string): number | undefined {
  const match = /^([A-Ga-g])(#|b)?(-?\d)$/.exec(text.trim());
  if (!match) {
    return undefined;
  }
  const [, letter, accidental, oct] = match;
  const step = LETTER_STEPS[letter!.toUpperCase()]! + (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
  return (Number(oct) + 1) * 12 + step;
}

export interface NearestNote {
  midi: number;
  name: string;
  /** Frequency of that note at the given concert pitch. */
  frequency: number;
  /** How far the input is from it: −50 … +50, positive = sharp. */
  cents: number;
}

/** The equal-tempered note closest to a frequency, and how far off the frequency is. */
export function nearestNote(frequency: number, a4 = DEFAULT_A4): NearestNote {
  const midi = Math.round(frequencyToMidi(frequency, a4));
  const target = midiToFrequency(midi, a4);
  return { midi, name: noteName(midi), frequency: target, cents: centsBetween(frequency, target) };
}
