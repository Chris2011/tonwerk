import { centsBetween, DEFAULT_A4, midiToFrequency } from './notes';

/**
 * Tunings of string instruments. Strings are MIDI numbers from the lowest-sounding (thickest) string up,
 * except re-entrant tunings like the ukulele, where they follow the order on the neck. Display names
 * belong to the plugin that shows them (key by `id`).
 */
export type StringInstrument = 'guitar' | 'bass' | 'ukulele';

export interface Tuning {
  id: string;
  instrument: StringInstrument;
  strings: readonly number[];
}

export const TUNINGS = [
  { id: 'guitar-standard', instrument: 'guitar', strings: [40, 45, 50, 55, 59, 64] }, // E2 A2 D3 G3 B3 E4
  { id: 'guitar-drop-d', instrument: 'guitar', strings: [38, 45, 50, 55, 59, 64] }, // D2 A2 D3 G3 B3 E4
  { id: 'guitar-half-step-down', instrument: 'guitar', strings: [39, 44, 49, 54, 58, 63] }, // Eb2 Ab2 Db3 Gb3 Bb3 Eb4
  { id: 'guitar-dadgad', instrument: 'guitar', strings: [38, 45, 50, 55, 57, 62] }, // D2 A2 D3 G3 A3 D4
  { id: 'guitar-open-g', instrument: 'guitar', strings: [38, 43, 50, 55, 59, 62] }, // D2 G2 D3 G3 B3 D4
  { id: 'guitar-open-d', instrument: 'guitar', strings: [38, 45, 50, 54, 57, 62] }, // D2 A2 D3 F#3 A3 D4
  { id: 'guitar-open-e', instrument: 'guitar', strings: [40, 47, 52, 56, 59, 64] }, // E2 B2 E3 G#3 B3 E4
  { id: 'bass-4', instrument: 'bass', strings: [28, 33, 38, 43] }, // E1 A1 D2 G2
  { id: 'bass-5', instrument: 'bass', strings: [23, 28, 33, 38, 43] }, // B0 E1 A1 D2 G2
  { id: 'ukulele-standard', instrument: 'ukulele', strings: [67, 60, 64, 69] }, // G4 C4 E4 A4 (re-entrant)
] as const satisfies readonly Tuning[];

export type TuningId = (typeof TUNINGS)[number]['id'];

export function findTuning(id: string): Tuning | undefined {
  return TUNINGS.find((t) => t.id === id);
}

export interface NearestString {
  /** Index into `tuning.strings`. */
  index: number;
  midi: number;
  frequency: number;
  /** Deviation from that string, positive = sharp. */
  cents: number;
}

/** The string of a tuning a frequency is closest to (auto mode of a tuner). */
export function nearestString(frequency: number, tuning: Tuning, a4 = DEFAULT_A4): NearestString {
  let best: NearestString | undefined;
  tuning.strings.forEach((midi, index) => {
    const target = midiToFrequency(midi, a4);
    const cents = centsBetween(frequency, target);
    if (!best || Math.abs(cents) < Math.abs(best.cents)) {
      best = { index, midi, frequency: target, cents };
    }
  });
  if (!best) {
    throw new Error(`Tuning "${tuning.id}" has no strings`);
  }
  return best;
}
