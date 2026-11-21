import type { ServiceMap } from '@/plugin-api';

export type Theory = ServiceMap['theory'];
export type Tuning = Parameters<Theory['nearestString']>[1];
export type TunerMode = 'auto' | 'manual';

/** Within this many cents a string counts as in tune (MASTERPLAN 7.1). */
export const IN_TUNE_CENTS = 3;
/** Further than this from every string, auto mode shows the plain note instead of a string. */
const OFF_STRING_CENTS = 100;

export interface TunerTarget {
  /** String the player is tuning, or null when the note belongs to no string. */
  stringIndex: number | null;
  /** Note to tune to, e.g. "A2". */
  name: string;
  /** Deviation, positive = too high. */
  cents: number;
  inTune: boolean;
}

/**
 * What to tune to: in auto mode the nearest string of the tuning (or the nearest note when far from any
 * string), in manual mode the chosen string.
 */
export function tunerTarget(
  theory: Theory,
  frequency: number,
  tuning: Tuning,
  mode: TunerMode,
  selectedString: number,
  a4: number,
): TunerTarget {
  const result = (stringIndex: number | null, name: string, cents: number): TunerTarget => ({
    stringIndex,
    name,
    cents,
    inTune: Math.abs(cents) <= IN_TUNE_CENTS,
  });
  if (mode === 'manual') {
    const midi = tuning.strings[selectedString] ?? tuning.strings[0]!;
    return result(selectedString, theory.noteName(midi), theory.centsBetween(frequency, theory.midiToFrequency(midi, a4)));
  }
  const string = theory.nearestString(frequency, tuning, a4);
  if (Math.abs(string.cents) > OFF_STRING_CENTS) {
    const note = theory.nearestNote(frequency, a4);
    return result(null, note.name, note.cents);
  }
  return result(string.index, theory.noteName(string.midi), string.cents);
}
