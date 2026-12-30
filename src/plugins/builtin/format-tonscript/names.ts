/** General MIDI drums by the names they are typed with; any other is `#` and its number. */
export const DRUMS: Record<string, number> = {
  kick: 36,
  snare: 38,
  rim: 37,
  clap: 39,
  hihat: 42,
  pedal: 44,
  open: 46,
  lowtom: 45,
  midtom: 47,
  hightom: 50,
  floortom: 43,
  crash: 49,
  ride: 51,
  bell: 53,
  splash: 55,
  china: 52,
  cowbell: 56,
  tambourine: 54,
  shaker: 70,
};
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

export const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const SHARP = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const FLAT = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];
export const noteName = (pitch: number, flats: boolean) => (flats ? FLAT : SHARP)[pitch % 12]!;

/** So many notes in the time of so many, where only the first is said. */
export const timeOf = (notes: number) => ({ 2: 3, 3: 2, 4: 3, 5: 4, 6: 4, 7: 4 })[notes] ?? 8;
