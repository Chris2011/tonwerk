import { centsBetween, DEFAULT_A4, midiToFrequency } from './notes';

/**
 * Tunings of string instruments. Strings are MIDI numbers in the order they sit on the instrument, from
 * the string nearest the player's chin/thumb side as players list them (low E first on a guitar); re-entrant
 * tunings (ukulele, 5-string banjo) keep that order. Display names belong to the plugin that shows them.
 */
export const INSTRUMENTS = [
  'guitar-6',
  'guitar-7',
  'guitar-12',
  'ukulele',
  'bass-4',
  'bass-5',
  'violin',
  'viola',
  'cello',
  'cavaquinho',
  'mandolin',
  'balalaika',
  'banjo-4',
  'banjo-5',
] as const;

export type StringInstrument = (typeof INSTRUMENTS)[number];

export interface Tuning {
  id: string;
  instrument: StringInstrument;
  strings: readonly number[];
}

export const TUNINGS = [
  { id: 'guitar-standard', instrument: 'guitar-6', strings: [40, 45, 50, 55, 59, 64] }, // E2 A2 D3 G3 B3 E4
  { id: 'guitar-drop-d', instrument: 'guitar-6', strings: [38, 45, 50, 55, 59, 64] }, // D2 A2 D3 G3 B3 E4
  { id: 'guitar-half-step-down', instrument: 'guitar-6', strings: [39, 44, 49, 54, 58, 63] }, // Eb2 Ab2 Db3 Gb3 Bb3 Eb4
  { id: 'guitar-dadgad', instrument: 'guitar-6', strings: [38, 45, 50, 55, 57, 62] }, // D2 A2 D3 G3 A3 D4
  { id: 'guitar-open-g', instrument: 'guitar-6', strings: [38, 43, 50, 55, 59, 62] }, // D2 G2 D3 G3 B3 D4
  { id: 'guitar-open-d', instrument: 'guitar-6', strings: [38, 45, 50, 54, 57, 62] }, // D2 A2 D3 F#3 A3 D4
  { id: 'guitar-open-e', instrument: 'guitar-6', strings: [40, 47, 52, 56, 59, 64] }, // E2 B2 E3 G#3 B3 E4
  { id: 'guitar-7-standard', instrument: 'guitar-7', strings: [35, 40, 45, 50, 55, 59, 64] }, // B1 E2 A2 D3 G3 B3 E4
  // Twelve strings in six pairs; the four low pairs add an octave string, the two high pairs a unison string.
  { id: 'guitar-12-standard', instrument: 'guitar-12', strings: [52, 40, 57, 45, 62, 50, 67, 55, 59, 59, 64, 64] },
  { id: 'ukulele-standard', instrument: 'ukulele', strings: [67, 60, 64, 69] }, // G4 C4 E4 A4 (re-entrant)
  { id: 'bass-4', instrument: 'bass-4', strings: [28, 33, 38, 43] }, // E1 A1 D2 G2
  { id: 'bass-5', instrument: 'bass-5', strings: [23, 28, 33, 38, 43] }, // B0 E1 A1 D2 G2
  { id: 'violin-standard', instrument: 'violin', strings: [55, 62, 69, 76] }, // G3 D4 A4 E5
  { id: 'viola-standard', instrument: 'viola', strings: [48, 55, 62, 69] }, // C3 G3 D4 A4
  { id: 'cello-standard', instrument: 'cello', strings: [36, 43, 50, 57] }, // C2 G2 D3 A3
  { id: 'cavaquinho-standard', instrument: 'cavaquinho', strings: [62, 67, 71, 74] }, // D4 G4 B4 D5
  { id: 'mandolin-standard', instrument: 'mandolin', strings: [55, 62, 69, 76] }, // G3 D4 A4 E5 (four pairs in unison)
  { id: 'balalaika-standard', instrument: 'balalaika', strings: [64, 64, 69] }, // E4 E4 A4 (prima)
  { id: 'banjo-4-standard', instrument: 'banjo-4', strings: [48, 55, 62, 69] }, // C3 G3 D4 A4 (tenor)
  { id: 'banjo-5-standard', instrument: 'banjo-5', strings: [67, 50, 55, 59, 62] }, // G4 D3 G3 B3 D4 (open G, re-entrant)
] as const satisfies readonly Tuning[];

export type TuningId = (typeof TUNINGS)[number]['id'];

export function findTuning(id: string): Tuning | undefined {
  return TUNINGS.find((t) => t.id === id);
}

/** The tunings of one instrument, the standard tuning first. */
export function tuningsOf(instrument: StringInstrument): Tuning[] {
  return TUNINGS.filter((t) => t.instrument === instrument);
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
