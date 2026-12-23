/** The roots to pick, black keys written as players mostly do. */
export const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
/** The kinds of chords to pick, as suffixes; any other chord opens through its address. */
export const TYPES = ['', 'm', '7', 'm7', 'maj7', 'sus2', 'sus4', '7sus4', 'add9', '6', 'm6', '9', 'dim', 'dim7', 'm7b5', 'aug', '5'];
/** The first of them, the ones most songs get by with. */
export const COMMON_TYPES = 7;
/** The instruments with shapes, and the tuning each is shown in. */
export const INSTRUMENTS = [
  { id: 'guitar', tuning: 'guitar-standard' },
  { id: 'ukulele', tuning: 'ukulele-standard' },
  { id: 'bass', tuning: 'bass-4' },
] as const;
export type Instrument = (typeof INSTRUMENTS)[number]['id'];

/** The strings of an instrument's tuning, low to high as played. */
export const stringsOf = (instrument: Instrument, theory: { findTuning(id: string): { strings: readonly number[] } | undefined }) =>
  theory.findTuning(INSTRUMENTS.find((i) => i.id === instrument)!.tuning)!.strings;
