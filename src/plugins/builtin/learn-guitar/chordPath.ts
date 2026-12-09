import type { ServiceMap } from '@/plugin-api';

type LearnPath = Parameters<ServiceMap['learnPath']['registerPath']>[0];
type Exercise = LearnPath['units'][number]['exercises'][number];
type Melody = [note: string, beats: number][];

const no = null;
/** The first five chords, as the fingers stand: per string, the lowest first – fret (null: not played) and finger. */
export const SHAPES = {
  Em: { name: 'Em', frets: [0, 2, 2, 0, 0, 0], fingers: [no, 2, 3, no, no, no] },
  Am: { name: 'Am', frets: [no, 0, 2, 2, 1, 0], fingers: [no, no, 2, 3, 1, no] },
  C: { name: 'C', frets: [no, 3, 2, 0, 1, 0], fingers: [no, 3, 2, no, 1, no] },
  G: { name: 'G', frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, no, no, no, 3] },
  D: { name: 'D', frets: [no, no, 0, 2, 3, 2], fingers: [no, no, no, 1, 3, 2] },
};
type ChordName = keyof typeof SHAPES;

const K = 'learn-guitar.chordPath';
const lesson = (icon: string, id: string): Exercise => ({
  type: 'lesson',
  icon,
  title: `${K}.lessons.${id}.title`,
  text: `${K}.lessons.${id}.text`,
});
const play = (title: 'one' | 'changes', ...names: ChordName[]): Exercise => ({
  type: 'play-chords',
  title: `${K}.${title}`,
  chords: names.map((name) => SHAPES[name]),
});
const string = (note: string, id: string): Exercise => ({
  type: 'play-note',
  note,
  clef: 'guitar',
  keyboard: false,
  hint: `learn-guitar.strings.${id}`,
  instrument: 'guitar',
});
const strum = (prompt: string, beats: number[], beatsPerBar = 4): Exercise => ({
  type: 'rhythm',
  prompt: `${K}.strum.${prompt}`,
  beats,
  beatsPerBar,
  bpm: 70,
  microphone: true,
});

/** Amazing Grace (tune "New Britain", traditional, public domain) in G: a pickup, then sixteen bars of three. */
const SONG_BARS: (ChordName | null)[] = [no, 'G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'D', 'G', 'G'];
const turn = (first: string): Melody => [
  [first, 2],
  ['B4', 0.5],
  ['G4', 0.5],
  ['B4', 2],
  ['A4', 1],
];
const FALL: Melody = [
  ['G4', 2],
  ['E4', 1],
  ['D4', 2],
  ['D4', 1],
];
const MELODY: Melody = [
  ['', 2],
  ['D4', 1],
  ...turn('G4'),
  ...FALL,
  ...turn('G4'),
  ['D5', 3],
  ['D5', 2],
  ['B4', 1],
  ...turn('D5'),
  ...FALL,
  ...turn('G4'),
  ['G4', 3],
  ['G4', 3],
];
export const SONG = { bars: SONG_BARS.map((name) => (name ? SHAPES[name] : null)), beats: 3, bpm: 80, melody: MELODY };
/** The song's chords where they change: in the lesson, it waits at each change. */
const SONG_CHANGES = SONG_BARS.filter((name): name is ChordName => name !== null).filter((name, i, all) => name !== all[i - 1]);

const unit = (id: string, ...exercises: Exercise[]) => ({ id, title: `${K}.units.${id}`, exercises });

/**
 * The chord path (MASTERPLAN 7.5, "lessons"): from holding the guitar to the first song. Each unit a short text, then
 * something the app hears.
 */
export const chordPath: LearnPath = {
  id: 'learn-guitar.chords',
  title: `${K}.title`,
  subtitle: 'learn-guitar.path.subtitle',
  icon: '🤘',
  units: [
    unit('holding', lesson('🪑', 'sit'), lesson('🖐️', 'hands'), string('E2', 'lowE')),
    unit(
      'strings',
      lesson('🎸', 'strings'),
      string('E2', 'lowE'),
      string('A2', 'a'),
      string('D3', 'd'),
      string('G3', 'g'),
      string('B3', 'b'),
      string('E4', 'highE'),
    ),
    unit('em', lesson('📋', 'diagram'), lesson('✌️', 'em'), play('one', 'Em')),
    unit('am', lesson('☝️', 'am'), play('one', 'Am'), play('changes', 'Em', 'Am', 'Em', 'Am')),
    unit('c', lesson('🤏', 'c'), play('one', 'C'), play('changes', 'Am', 'C', 'Am', 'C')),
    unit('g', lesson('🤟', 'g'), play('one', 'G'), play('changes', 'Em', 'G', 'Em', 'G')),
    unit('d', lesson('🔺', 'd'), play('one', 'D'), play('changes', 'G', 'D', 'G', 'D')),
    unit(
      'changes',
      lesson('🔁', 'changes'),
      play('changes', 'G', 'C', 'G', 'C'),
      play('changes', 'C', 'G', 'D', 'G'),
      play('changes', 'G', 'D', 'Em', 'C', 'G'),
      play('changes', 'Am', 'C', 'G', 'D', 'Em'),
    ),
    unit(
      'strumming',
      lesson('👋', 'strumming'),
      strum('beats', [0, 1, 2, 3]),
      strum('half', [0, 2]),
      strum('upstroke', [0, 1, 1.5, 2, 3]),
      strum('waltz', [0, 1, 2], 3),
    ),
    unit('song', lesson('🎵', 'song'), {
      type: 'play-chords',
      title: `${K}.song`,
      chords: SONG_CHANGES.map((name) => SHAPES[name]),
      song: SONG,
    }),
  ],
};
