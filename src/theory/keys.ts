/**
 * Keys: their scales spelled as written (every letter once – F♯ major has E♯, not F), the chords built on each degree,
 * the key signature, the circle of fifths, and which keys hold a set of notes. Worked out, no tables of keys.
 */

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
type Letter = (typeof LETTERS)[number];
/** Pitch class of each letter without ♯ or ♭. */
const NATURAL = [0, 2, 4, 5, 7, 9, 11];

export type KeyMode = 'major' | 'minor';
export interface Key {
  letter: Letter;
  /** -1 = ♭, 1 = ♯ (the tonic of a key needs no more). */
  accidental: number;
  mode: KeyMode;
}

/** Semitones of each degree above the tonic: major and natural minor. */
const STEPS: Record<KeyMode, number[]> = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
export type KeyTriad = 'major' | 'minor' | 'diminished';
/** The triad on each degree. */
const TRIADS: Record<KeyMode, KeyTriad[]> = {
  major: ['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'],
  minor: ['minor', 'diminished', 'major', 'minor', 'minor', 'major', 'major'],
};
const SUFFIX: Record<KeyTriad, string> = { major: '', minor: 'm', diminished: 'dim' };
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** The tonic as it is usually written – the spelling with fewer ♯ or ♭ (F♯ major and E♭ minor where it is a tie). */
const TONICS: Record<KeyMode, string[]> = {
  major: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
  minor: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'],
};

/** A note as written: "C", "F#", "Bb", "E#", "Cb", "F##". */
export const noteText = (letter: Letter, accidental: number) =>
  `${letter}${accidental > 0 ? '#'.repeat(accidental) : 'b'.repeat(-accidental)}`;
const pcOf = (letter: Letter, accidental: number) => (NATURAL[LETTERS.indexOf(letter)]! + accidental + 12) % 12;

/** "G" → G major, "F#m" → F♯ minor, "Bbm" → B♭ minor; undefined for anything else. */
export function parseKey(text: string): Key | undefined {
  const match = /^([A-G])(#|♯|b|♭)?(m)?$/.exec(text.trim());
  if (!match) {
    return undefined;
  }
  const accidental = !match[2] ? 0 : match[2] === '#' || match[2] === '♯' ? 1 : -1;
  return { letter: match[1] as Letter, accidental, mode: match[3] ? 'minor' : 'major' };
}

/** "G", "F#m", "Bbm" – what `parseKey` reads back. */
export const keyName = (key: Key) => `${noteText(key.letter, key.accidental)}${key.mode === 'minor' ? 'm' : ''}`;

/** The key on a tonic (pitch class), spelled as it is usually written. */
export const keyFor = (tonic: number, mode: KeyMode): Key =>
  parseKey(TONICS[mode][((tonic % 12) + 12) % 12]! + (mode === 'minor' ? 'm' : ''))!;

/** Pitch class of a key's tonic. */
export const keyTonic = (key: Key) => pcOf(key.letter, key.accidental);

export interface ScaleNote {
  /** 1 … 7 */
  degree: number;
  pc: number;
  letter: Letter;
  accidental: number;
  /** As written: "F#", "Bb", "E#". */
  name: string;
}

/** The seven notes of a key from its tonic up, each letter once. */
export function keyScale(key: Key): ScaleNote[] {
  const start = LETTERS.indexOf(key.letter);
  const tonic = keyTonic(key);
  return STEPS[key.mode].map((step, i) => {
    const letter = LETTERS[(start + i) % 7]!;
    const pc = (tonic + step) % 12;
    // the smallest move from the plain letter: -2 … 2
    const accidental = ((pc - pcOf(letter, 0) + 18) % 12) - 6;
    return { degree: i + 1, pc, letter, accidental, name: noteText(letter, accidental) };
  });
}

export interface KeyChord {
  degree: number;
  /** "I", "ii", "vii°" – capitals for major chords. */
  roman: string;
  triad: KeyTriad;
  /** The chord symbol: "G", "Em", "F#dim". */
  symbol: string;
  root: ScaleNote;
  /** Its three notes, root first, as pitch classes. */
  pcs: number[];
}

/** The triads on the seven degrees: in major I ii iii IV V vi vii°, in minor i ii° III iv v VI VII. */
export function keyChords(key: Key): KeyChord[] {
  const scale = keyScale(key);
  return TRIADS[key.mode].map((triad, i) => {
    const numeral = ROMAN[i]!;
    return {
      degree: i + 1,
      roman: triad === 'major' ? numeral : `${numeral.toLowerCase()}${triad === 'diminished' ? '°' : ''}`,
      triad,
      symbol: `${scale[i]!.name}${SUFFIX[triad]}`,
      root: scale[i]!,
      pcs: [0, 2, 4].map((third) => scale[(i + third) % 7]!.pc),
    };
  });
}

/** The key signature: how many ♯ (positive) or ♭ (negative). */
export const keySignature = (key: Key) => keyScale(key).reduce((sum, note) => sum + note.accidental, 0);

/** The major and minor key with the same notes (C major ↔ A minor). */
export const relativeKey = (key: Key): Key =>
  key.mode === 'major' ? keyFor(keyTonic(key) + 9, 'minor') : keyFor(keyTonic(key) + 3, 'major');

/** The major keys round the circle of fifths, from C clockwise: each a fifth above the one before, one ♯ more (or ♭ less). */
export const CIRCLE_OF_FIFTHS: Key[] = Array.from({ length: 12 }, (_, i) => keyFor(i * 7, 'major'));

export interface KeyFit {
  /** The major key; its relative minor has the same notes. */
  key: Key;
  /** How many of the notes are in it. */
  inside: number;
  /** The notes that are not (pitch classes). */
  outside: number[];
}

/** Which major keys (and so their relative minors) hold a set of notes: the best fits first, fewest notes outside. */
export function keysWithNotes(pcs: readonly number[]): KeyFit[] {
  const notes = [...new Set(pcs.map((pc) => ((pc % 12) + 12) % 12))];
  return CIRCLE_OF_FIFTHS.map((key) => {
    const scale = keyScale(key).map((n) => n.pc);
    const outside = notes.filter((pc) => !scale.includes(pc));
    return { key, inside: notes.length - outside.length, outside };
  }).sort((a, b) => a.outside.length - b.outside.length || Math.abs(keySignature(a.key)) - Math.abs(keySignature(b.key)));
}
