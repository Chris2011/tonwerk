/**
 * Chord symbols as they stand in chord sheets: "Am7", "F#m7b5", "Bbsus4", "C/G", "D6/9", "E♭maj7". A symbol is split
 * into its root, the rest (the suffix, kept as written) and an optional bass note, so it can be transposed and spelled
 * with ♯ or ♭, and reduced to its triad (simplify). No library: chord sheets need only this much.
 */

/** Pitch class of each letter (0 = C). */
const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** How black keys are written: C# or Db. */
export type Spelling = 'sharp' | 'flat';

export interface ChordSymbol {
  /** Pitch class of the root, 0 = C. */
  root: number;
  /** Everything after the root as written ("m7b5", "sus4", "" for major). */
  suffix: string;
  /** Pitch class of the bass note of a slash chord ("C/G" → 7). */
  bass?: number;
  /** How the root was written. */
  spelling: Spelling;
}

/** The triad a chord comes down to when it is simplified. */
export type Triad = 'major' | 'minor' | 'diminished' | 'augmented' | 'sus2' | 'sus4' | 'power';

const NOTE = /^([A-G])(#|♯|b|♭)?/;
/**
 * What may follow the root: a quality, a number (6, 7, 9, 11, 13, 6/9), alterations, sus and add, in brackets or not.
 * Anything else ("Chorus", "Am I") is no chord.
 */
const SUFFIX =
  /^(?:m(?!aj)|min|-|maj|M|Δ|dim|°|aug|\+|ø)?(?:maj|M|Δ)?(?:\d{1,2}|6\/9|69)?(?:\(?(?:sus[24]?|add\d{1,2}|no\d|[#♯b♭+-]\d{1,2}|maj\d{1,2})\)?)*$/;

function readNote(text: string): { pc: number; spelling: Spelling; length: number } | undefined {
  const match = NOTE.exec(text);
  if (!match) {
    return undefined;
  }
  const [whole, letter, accidental] = match;
  const shift = accidental === '#' || accidental === '♯' ? 1 : accidental ? -1 : 0;
  return { pc: (LETTERS[letter!]! + shift + 12) % 12, spelling: shift < 0 ? 'flat' : 'sharp', length: whole.length };
}

/** Reads a chord symbol; undefined when the text is no chord. */
export function parseChord(text: string): ChordSymbol | undefined {
  const symbol = text.trim();
  const root = readNote(symbol);
  if (!root) {
    return undefined;
  }
  let rest = symbol.slice(root.length);
  let bass: number | undefined;
  // a slash chord – but "6/9" is a chord of its own
  const slash = rest.replace('6/9', '').lastIndexOf('/');
  if (slash >= 0) {
    const at = rest.lastIndexOf('/');
    const note = readNote(rest.slice(at + 1));
    if (!note || note.length !== rest.length - at - 1) {
      return undefined;
    }
    bass = note.pc;
    rest = rest.slice(0, at);
  }
  if (!SUFFIX.test(rest)) {
    return undefined;
  }
  return { root: root.pc, suffix: rest, ...(bass === undefined ? {} : { bass }), spelling: root.spelling };
}

/** True for "Am", "G7", "C/G"; false for words like "Am I" or "Chorus". */
export const isChord = (text: string): boolean => parseChord(text) !== undefined;

const name = (pc: number, spelling: Spelling) => (spelling === 'flat' ? FLAT_NAMES : SHARP_NAMES)[((pc % 12) + 12) % 12]!;

/** Writes a chord symbol back, its notes with ♯ or ♭ (the root's own spelling unless given). */
export function chordSymbol(chord: ChordSymbol, spelling: Spelling = chord.spelling): string {
  return `${name(chord.root, spelling)}${chord.suffix}${chord.bass === undefined ? '' : `/${name(chord.bass, spelling)}`}`;
}

/** Moves a chord by `semitones`; text that is no chord stays as it is. */
export function transposeChord(text: string, semitones: number, spelling?: Spelling): string {
  const chord = parseChord(text);
  if (!chord) {
    return text;
  }
  const move = (pc: number) => (((pc + semitones) % 12) + 12) % 12;
  return chordSymbol({ ...chord, root: move(chord.root), ...(chord.bass === undefined ? {} : { bass: move(chord.bass) }) }, spelling);
}

/** What a chord's suffix comes down to: "m7" → minor, "7sus4" → sus4, "m7b5" → diminished, "maj9" → major. */
export function triadOf(suffix: string): Triad {
  if (/^(dim|°|ø)|^m7?b5|^m7?♭5/.test(suffix)) {
    return 'diminished';
  }
  if (/^(aug|\+)|#5|♯5/.test(suffix)) {
    return 'augmented';
  }
  if (/sus2/.test(suffix)) {
    return 'sus2';
  }
  if (/sus/.test(suffix)) {
    return 'sus4';
  }
  if (suffix === '5') {
    return 'power';
  }
  return /^(m(?!aj)|min|-)/.test(suffix) ? 'minor' : 'major';
}

const TRIAD_SUFFIX: Record<Triad, string> = {
  major: '',
  minor: 'm',
  diminished: 'dim',
  augmented: 'aug',
  sus2: 'sus2',
  sus4: 'sus4',
  power: '5',
};

/** The chord as its plain triad, without the bass note: "Am7" → "Am", "Cmaj9/E" → "C", "G7sus4" → "Gsus4". */
export function simplifyChord(text: string): string {
  const chord = parseChord(text);
  return chord ? chordSymbol({ root: chord.root, suffix: TRIAD_SUFFIX[triadOf(chord.suffix)], spelling: chord.spelling }) : text;
}
