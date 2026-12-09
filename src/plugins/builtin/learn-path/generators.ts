import type { ServiceMap } from '@/plugin-api';
import type {
  ChordsLevel,
  DirectionLevel,
  IntervalsLevel,
  Level,
  NotesLevel,
  ProgressionsLevel,
  RhythmLevel,
  ScalesLevel,
  SightReadingLevel,
  Skill,
  SkillKind,
} from './curriculum';
import { melody } from './melody';
import type { Random } from './random';
import type { Exercise } from './types';

/**
 * Exercise generators (MASTERPLAN "procedural lessons"): a skill's level and a random source in, one exercise out –
 * for the exercise types the framework already plays (`recognise-note`, `play-note`, `listen`, `rhythm`, `song`).
 * Pure: the same random source gives the same exercise.
 *
 * shortcut: the staff draws no key signatures and spells every black key as a sharp, so levels with `keys` give the
 * notes of the key with their own ♯ – upgrade the staff (signatures, flats) before the advanced reading levels go live.
 */
export type Theory = Pick<ServiceMap['theory'], 'parseNote' | 'noteName'>;
export interface GeneratorInput<L> {
  level: Level<L>;
  random: Random;
  theory: Theory;
  /** The instrument whose curriculum it is (`piano`, `guitar` …): its sound and its staff. */
  instrument: string;
  /** An item to practise again ("C4", "interval-7", "chord-minor" …): used when the level has it. */
  focus?: string;
}
type Generator<L> = (input: GeneratorInput<L>) => Exercise;

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Pitch class of a key or scale root: "C", "F#", "Bb". */
const pitchOf = (name: string) => (LETTERS[name[0]!]! + (name.includes('#') ? 1 : name.includes('b') ? -1 : 0) + 12) % 12;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const SCALES: Record<string, number[]> = {
  major: MAJOR,
  minor: [0, 2, 3, 5, 7, 8, 10],
  'major pentatonic': [0, 2, 4, 7, 9],
  'minor pentatonic': [0, 3, 5, 7, 10],
};
/** Chord qualities as semitones above the root (the names the curriculum uses). */
const CHORDS: Record<string, number[]> = {
  major: [0, 4, 7],
  minor: [0, 3, 7],
  diminished: [0, 3, 6],
  augmented: [0, 4, 8],
  major7: [0, 4, 7, 11],
  minor7: [0, 3, 7, 10],
  dominant7: [0, 4, 7, 10],
  'half-diminished7': [0, 3, 6, 10],
};
/** Note values in beats (a quarter is one beat). */
const VALUES: Record<string, number> = {
  whole: 4,
  'dotted-half': 3,
  half: 2,
  'dotted-quarter': 1.5,
  quarter: 1,
  'dotted-eighth': 0.75,
  eighth: 0.5,
  sixteenth: 0.25,
};
const BEATS_PER_BAR = 4;

/** The focused item when the level has it, a random one otherwise. */
const choose = <T>(items: readonly T[], random: Random, focused: T | undefined) =>
  focused !== undefined && items.includes(focused) ? focused : random.pick(items);
/** The value an item names after its prefix: "interval-7" → "7". */
const focusOf = (focus: string | undefined, prefix: string) => (focus?.startsWith(prefix) ? focus.slice(prefix.length) : undefined);

/** The sound the exercise plays: the recorded instrument where there is one, the piano otherwise. */
const soundOf = (instrument: string) => (['guitar', 'bass', 'ukulele', 'banjo'].includes(instrument) ? instrument : 'piano');

/** The notes of a level's range a learner may get: naturals, a key's notes, or all of them. */
function notesOf({ from, to, accidentals, keys }: NotesLevel, random: Random, theory: Theory): number[] {
  const range = Array.from({ length: theory.parseNote(to)! - theory.parseNote(from)! + 1 }, (_, i) => theory.parseNote(from)! + i);
  if (keys?.length) {
    const tonic = pitchOf(random.pick(keys));
    return range.filter((m) => MAJOR.includes((m - tonic + 12) % 12));
  }
  return accidentals ? range : range.filter((m) => MAJOR.includes(m % 12));
}

const readNotes: Generator<NotesLevel> = ({ level, random, theory, instrument, focus }) => {
  const midi = choose(notesOf(level, random, theory), random, focus ? theory.parseNote(focus) : undefined);
  const fretted = !!level.strings;
  return {
    type: 'recognise-note',
    note: theory.noteName(midi),
    clef: fretted || instrument === 'guitar' ? 'guitar' : level.clef,
    // a sharp has no letter of its own: those are answered on the keys
    answerWith: level.accidentals || level.keys?.length ? 'keys' : random.pick(['names', 'keys'] as const),
  };
};

const playNotes: Generator<NotesLevel> = ({ level, random, theory, instrument, focus }) => {
  const focused = focus ? theory.parseNote(focus) : undefined;
  if (level.strings && level.frets) {
    // a string and a fret in reach, inside the level's range
    const [low, high] = level.frets;
    const [from, to] = [theory.parseNote(level.from)!, theory.parseNote(level.to)!];
    const places = level.strings.flatMap((open) =>
      Array.from({ length: high - low + 1 }, (_, i) => open + low + i).filter(
        (m) => m >= from && m <= to && (level.accidentals || MAJOR.includes(m % 12)),
      ),
    );
    const midi = choose(places, random, focused);
    return { type: 'play-note', note: theory.noteName(midi), clef: 'guitar', keyboard: false, instrument: soundOf(instrument) };
  }
  const midi = choose(notesOf(level, random, theory), random, focused);
  return { type: 'play-note', note: theory.noteName(midi), clef: level.clef, instrument: soundOf(instrument) };
};

const hearDirection: Generator<DirectionLevel> = ({ level, random, theory, instrument }) => {
  const first = random.int(48, 72);
  const second = first + random.int(level.smallest, level.biggest) * random.pick([1, -1]);
  return {
    type: 'listen',
    play: [[theory.noteName(first)], [theory.noteName(second)]],
    question: 'learn-path.generated.higher',
    options: ['learn-path.generated.first', 'learn-path.generated.second'],
    answer: second > first ? 'learn-path.generated.second' : 'learn-path.generated.first',
    item: 'higher-lower',
    instrument: soundOf(instrument),
  };
};

/** Up to four answers: the right one and others of the level, in random order. */
const answers = (right: string, all: readonly string[], random: Random) =>
  random.sample(
    [
      right,
      ...random.sample(
        all.filter((a) => a !== right),
        3,
      ),
    ],
    4,
  );

const hearIntervals: Generator<IntervalsLevel> = ({ level, random, theory, instrument, focus }) => {
  const root = random.int(52, 67);
  const interval = choose(level.intervals, random, Number(focusOf(focus, 'interval-')) || undefined);
  const [a, b] = [theory.noteName(root), theory.noteName(root + interval)];
  const key = (n: number) => `learn-path.intervals.${n}`;
  return {
    type: 'listen',
    play: level.harmonic ? [[a, b]] : [[a], [b]],
    question: 'learn-path.generated.interval',
    options: answers(key(interval), level.intervals.map(key), random),
    answer: key(interval),
    item: `interval-${interval}`,
    instrument: soundOf(instrument),
  };
};

const hearChords: Generator<ChordsLevel> = ({ level, random, theory, instrument, focus }) => {
  const quality = choose(level.qualities, random, focusOf(focus, 'chord-'));
  const root = random.int(52, 62);
  let notes = CHORDS[quality]!.map((i) => root + i);
  // an inversion: the lowest notes go up an octave
  for (let i = level.inversions ? random.int(0, notes.length - 1) : 0; i > 0; i--) {
    notes = [...notes.slice(1), notes[0]! + 12];
  }
  const key = (q: string) => `learn-path.chords.${q}`;
  return {
    type: 'listen',
    play: [notes.map(theory.noteName)],
    question: 'learn-path.generated.chord',
    options: answers(key(quality), level.qualities.map(key), random),
    answer: key(quality),
    item: `chord-${quality}`,
    instrument: soundOf(instrument),
  };
};

/** A Roman numeral in a major key: its chord's notes, around middle C. */
function chordOf(numeral: string, tonic: number): number[] {
  const flat = numeral.startsWith('b') ? -1 : 0;
  const roman = numeral.replace(/^b|°$/g, '');
  const degree = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'].indexOf(roman.toUpperCase());
  const quality = numeral.endsWith('°') ? 'diminished' : roman === roman.toUpperCase() ? 'major' : 'minor';
  const root = 48 + ((tonic + MAJOR[degree]! + flat + 12) % 12);
  return CHORDS[quality]!.map((i) => root + i);
}

const hearProgressions: Generator<ProgressionsLevel> = ({ level, random, theory, instrument, focus }) => {
  const name = (p: readonly string[]) => p.join(' – ');
  const wanted = focusOf(focus, 'progression-');
  const progression = choose(
    level.progressions,
    random,
    level.progressions.find((p) => name(p) === wanted),
  );
  const tonic = random.int(0, 11);
  return {
    type: 'listen',
    play: progression.map((numeral) => chordOf(numeral, tonic).map(theory.noteName)),
    question: 'learn-path.generated.progression',
    // numerals read the same in every language: plain text, not i18n keys
    options: answers(name(progression), level.progressions.map(name), random),
    answer: name(progression),
    item: `progression-${name(progression)}`,
    instrument: soundOf(instrument),
  };
};

/** One bar of note values; without syncopation a value of a beat or longer starts on a beat. */
const rhythm: Generator<RhythmLevel> = ({ level, random }) => {
  const beats: number[] = [];
  for (let at = 0; at < BEATS_PER_BAR;) {
    const fits = level.values
      .map((v) => VALUES[v]!)
      .filter((length) => at + length <= BEATS_PER_BAR && (level.syncopation || length < 1 || Number.isInteger(at)));
    const length = random.pick(fits.length ? fits : [BEATS_PER_BAR - at]);
    beats.push(at);
    at += length;
  }
  return { type: 'rhythm', beats, beatsPerBar: BEATS_PER_BAR };
};

/** A scale up and down again, as a little song; it starts where the instrument has it. */
const scales: Generator<ScalesLevel> = ({ level, random, theory, instrument }) => {
  const name = random.pick(level.scales);
  const [, root, kind] = /^([A-G][b#]?) (.+)$/.exec(name)!;
  const steps = SCALES[kind!]!;
  const guitar = instrument === 'guitar';
  let tonic = (guitar ? 40 : 60) + ((pitchOf(root!) - (guitar ? 4 : 0) + 12) % 12);
  if (!guitar && tonic + 12 * level.octaves > 84) {
    tonic -= 12;
  }
  const up = [...Array.from({ length: level.octaves }, (_, o) => steps.map((s) => tonic + 12 * o + s)).flat(), tonic + 12 * level.octaves];
  const notes = [...up, ...up.slice(0, -1).reverse()].map(theory.noteName);
  return { type: 'song', title: name, notes, clef: guitar ? 'guitar' : 'treble', keyboard: !guitar, instrument: soundOf(instrument) };
};

/** A melody of our own in one of the level's keys, four notes a bar, to play from the staff (`melody.ts`). */
const sightReading: Generator<SightReadingLevel> = ({ level, random, theory, instrument }) => {
  const guitar = instrument === 'guitar';
  const notes = melody(
    {
      tonic: pitchOf(random.pick(level.keys)),
      from: theory.parseNote(level.from)!,
      to: theory.parseNote(level.to)!,
      length: level.bars * 4,
    },
    random,
  );
  return {
    type: 'song',
    title: 'learn-path.generated.sightReading',
    notes: notes.map(theory.noteName),
    // up to middle C it is the left hand's
    clef: guitar ? 'guitar' : theory.parseNote(level.to)! <= 60 ? 'bass' : 'treble',
    keyboard: !guitar,
    instrument: soundOf(instrument),
  };
};

/** The generator of each skill kind. */
export const GENERATORS: Partial<Record<SkillKind, Generator<never>>> = {
  'read-notes': readNotes,
  'play-notes': playNotes,
  'hear-direction': hearDirection,
  'hear-intervals': hearIntervals,
  'hear-chords': hearChords,
  'hear-progressions': hearProgressions,
  rhythm,
  scales,
  'sight-reading': sightReading,
};

/** One exercise for a level of a skill, or undefined when there is no generator for its kind yet. */
export function generateExercise(
  skill: Skill,
  level: number,
  random: Random,
  theory: Theory,
  instrument: string,
  focus?: string,
): Exercise | undefined {
  const generate = GENERATORS[skill.kind] as Generator<unknown> | undefined;
  return generate?.({ level: skill.levels[level]!, random, theory, instrument, focus });
}
