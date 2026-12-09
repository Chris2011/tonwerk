/**
 * The curriculum of an instrument (MASTERPLAN "procedural lessons"): what there is to learn, as data. Each skill has
 * levels from beginner to advanced; a level holds what a generator needs to make exercises for it (a note range, the
 * intervals, the note values …). Packages bring their curriculum (`curriculum.json`), the framework generates units
 * from it. Texts are i18n keys of the package that brings them.
 */

export const STAGES = ['beginner', 'intermediate', 'advanced'] as const;
export type Stage = (typeof STAGES)[number];

export interface Curriculum {
  /** Unique, below the package's plugin id: `learn-piano.curriculum`. */
  id: string;
  /** The instrument it teaches: `piano`, `guitar` … */
  instrument: string;
  title: string;
  skills: Skill[];
  /** What the song of the weekly challenge is made of; without it, there is none for this instrument. */
  challenge?: Omit<SightReadingLevel, 'bars'>;
  /** Paths through the skills (melody, chords, rhythm …), side by side. */
  paths?: CurriculumPath[];
}

/** A skill path: levels of skills in the order to learn them; each is practised and checked before the next. */
export interface CurriculumPath {
  /** Unique within the curriculum. */
  id: string;
  title: string;
  icon: string;
  /** `level` is an index into the skill's levels; `song`: what the little song at the end of a practice is made of. */
  steps: { skill: string; level: number; song?: SightReadingLevel }[];
}

/** A skill and its levels, easiest first; the kind decides which generator makes its exercises. */
export type Skill = { id: string; title: string } & (
  | { kind: 'read-notes'; levels: Level<NotesLevel>[] }
  | { kind: 'play-notes'; levels: Level<NotesLevel>[] }
  | { kind: 'hear-direction'; levels: Level<DirectionLevel>[] }
  | { kind: 'hear-intervals'; levels: Level<IntervalsLevel>[] }
  | { kind: 'hear-chords'; levels: Level<ChordsLevel>[] }
  | { kind: 'hear-progressions'; levels: Level<ProgressionsLevel>[] }
  | { kind: 'rhythm'; levels: Level<RhythmLevel>[] }
  | { kind: 'scales'; levels: Level<ScalesLevel>[] }
  | { kind: 'sight-reading'; levels: Level<SightReadingLevel>[] }
);
export type SkillKind = Skill['kind'];

/** One level of a skill: its stage and what the generator needs. */
export type Level<P> = { stage: Stage } & P;

/**
 * Notes to read or play: a range on a staff, accidentals or not, optional keys (signatures) and frets. Notes are
 * named as they sound – a guitar is written an octave higher, the generator takes care of that.
 */
export interface NotesLevel {
  clef: 'treble' | 'bass';
  /** Lowest and highest note, e.g. "C4" … "G4". */
  from: string;
  to: string;
  /** Sharps and flats outside a key. */
  accidentals: boolean;
  /** Keys whose signature is written ("G", "F", "Bb" …, major); none: C major without a signature. */
  keys?: string[];
  /** On a fretted instrument: the strings (MIDI note of the open string) and the frets to use. */
  strings?: number[];
  frets?: [number, number];
}

/** Higher or lower: the biggest and smallest step between the two notes (semitones). */
export interface DirectionLevel {
  smallest: number;
  biggest: number;
}

/** Intervals to tell apart (semitones, 1 … 12), played one after the other or together. */
export interface IntervalsLevel {
  intervals: number[];
  harmonic: boolean;
}

/** Chord qualities to tell apart (`major`, `minor`, `diminished`, `augmented`, `dominant7` …), with inversions or not. */
export interface ChordsLevel {
  qualities: string[];
  inversions: boolean;
}

/** Chord progressions to tell apart, as Roman numerals ("I", "IV", "V", "vi" …). */
export interface ProgressionsLevel {
  progressions: string[][];
}

/** Note values in a rhythm ("half", "quarter", "eighth", "sixteenth", "dotted-quarter" …), syncopated or not. */
export interface RhythmLevel {
  values: string[];
  syncopation: boolean;
  bars: number;
}

/** Scales to play, by key and kind ("C major", "A minor" …), over how many octaves. */
export interface ScalesLevel {
  scales: string[];
  octaves: number;
}

/** Short generated melodies to read and play: keys, range and length. */
export interface SightReadingLevel {
  keys: string[];
  from: string;
  to: string;
  bars: number;
}
