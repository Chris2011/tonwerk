/** Settings on lines of their own; those of `TEXTS` take any words. In the music `tempo=90`, `time=3/4` and `key=Am`. */
export const TEXTS = ['title', 'by', 'part', 'words'];
export const LINES = [...TEXTS, 'tempo', 'time', 'key', 'sound', 'tab', 'capo', 'right', 'left', 'first', 'second'];
/** The strings of a tab that needs no list of them, lowest first. */
export const STRINGS: Record<string, readonly number[]> = {
  guitar: [40, 45, 50, 55, 59, 64],
  bass: [28, 33, 38, 43],
  ukulele: [67, 60, 64, 69],
};
/** Letters behind a fret; `b` with the semitones is a bend, and `x` instead of the fret a dead note. */
export const TECHNIQUES = {
  h: 'hammer',
  p: 'pull',
  s: 'slide',
  v: 'vibrato',
  m: 'palmMute',
  l: 'letRing',
  n: 'harmonic',
} as const;

const SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const FLAT = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
export const noteName = (pitch: number, flats: boolean) => (flats ? FLAT : SHARP)[pitch % 12]!;

/** So many notes in the time of so many, where only the first is said. */
export const timeOf = (notes: number) => ({ 2: 3, 3: 2, 4: 3, 5: 4, 6: 4, 7: 4 })[notes] ?? 8;
