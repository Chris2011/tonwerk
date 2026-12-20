import { chordLine, drumLine, GM_DRUMS, STEP_TICKS, type PhraseNote, type Voice } from '@/plugin-api';

const STEPS = 16;
/** A bar (4/4). */
export const BAR = STEPS * STEP_TICKS;

/** What plays a loop, and where it goes: a track with this sound. */
export const PLAYERS = {
  drums: { icon: '🥁', instrumentId: GM_DRUMS },
  bass: { icon: '🎚️', instrumentId: 'sounds.bass' },
  keys: { icon: '🎹', instrumentId: 'sounds.piano' },
  guitar: { icon: '🎸', instrumentId: 'sounds.guitar' },
  synth: { icon: '🎛️', instrumentId: 'instruments-basic.synth' },
} as const;
export type Player = keyof typeof PLAYERS;
const VOICES: Record<Exclude<Player, 'drums'>, Voice> = { bass: 'bass', keys: 'keys', guitar: 'guitar', synth: 'pad' };

/** A loop ready to hear: its notes, over and over. */
export interface Loop {
  id: string;
  instrumentId: string;
  lengthTicks: number;
  notes: readonly Readonly<PhraseNote>[];
}

/**
 * Four bars of chords for each mood, as degrees of the song's major scale (1 … 7), for a song that has no chords yet:
 * all loops of a mood play them, so they go together.
 */
export const MOODS = {
  happy: { bpm: 112, degrees: [1, 5, 6, 4] },
  calm: { bpm: 80, degrees: [4, 1, 5, 6] },
  dark: { bpm: 92, degrees: [6, 4, 2, 3] },
  driving: { bpm: 128, degrees: [6, 5, 4, 5] },
} as const;
export type Mood = keyof typeof MOODS;

interface Steps {
  id: string;
  mood: Mood;
  player: Player;
  /** A bar as steps (`src/theory/phrase.ts`). Drums: a line for each drum, by its General MIDI note. */
  steps: string | Readonly<Record<number, string>>;
  /** The chord one string after the other, as a hand does. */
  strum?: boolean;
}
const [KICK, SNARE, CLAP, HAT, OPEN] = [36, 38, 39, 42, 46] as const;

/** The loops of the app: written for Tonwerk, free to use (CC0). */
export const LOOPS: readonly Steps[] = [
  {
    id: 'clapPop',
    mood: 'happy',
    player: 'drums',
    steps: { [KICK]: 'x...x...x...x...', [CLAP]: '....x.......x...', [HAT]: 'o.x.o.x.o.x.o.x.' },
  },
  {
    id: 'sunny',
    mood: 'happy',
    player: 'drums',
    steps: { [KICK]: 'X..x..x.X..x..x.', [SNARE]: '....x.......x...', [HAT]: 'x.o.x.o.x.o.x.o.' },
  },
  { id: 'bounce', mood: 'happy', player: 'bass', steps: '1.4.1.4.1.4.1.4.' },
  { id: 'stroll', mood: 'happy', player: 'bass', steps: '1---1-2-3---2-1-' },
  { id: 'bright', mood: 'happy', player: 'keys', steps: 'X-..x-..x-..x-..' },
  { id: 'broken', mood: 'happy', player: 'keys', steps: '1-2-3-4-3-2-3-2-' },
  { id: 'campfire', mood: 'happy', player: 'guitar', steps: 'X---x-o---o-x-o-', strum: true },

  {
    id: 'brushes',
    mood: 'calm',
    player: 'drums',
    steps: { [KICK]: 'x.........x.....', [SNARE]: '....o.......o...', [HAT]: 'o.o.o.o.o.o.o.o.' },
  },
  { id: 'anchor', mood: 'calm', player: 'bass', steps: '1-----------3---' },
  { id: 'sway', mood: 'calm', player: 'bass', steps: '1-----3-4-----3-' },
  { id: 'held', mood: 'calm', player: 'keys', steps: 'x---------------' },
  { id: 'ripple', mood: 'calm', player: 'keys', steps: '1-3-4-3-2-3-4-3-' },
  { id: 'picking', mood: 'calm', player: 'guitar', steps: '1-2-3-4-3-2-3-2-' },
  { id: 'warmPad', mood: 'calm', player: 'synth', steps: 'o---------------' },

  {
    id: 'halfTime',
    mood: 'dark',
    player: 'drums',
    steps: { [KICK]: 'X.....x...x.....', [SNARE]: '........X.......', [HAT]: 'x.x.x.xxx.x.x.x.' },
  },
  {
    id: 'cracked',
    mood: 'dark',
    player: 'drums',
    steps: { [KICK]: 'x..x......x..x..', [SNARE]: '....x..o.o..x...', [HAT]: 'x.x.x.x.x.x.x.x.' },
  },
  { id: 'deep', mood: 'dark', player: 'bass', steps: '1-----1---3-1---' },
  { id: 'pulse', mood: 'dark', player: 'bass', steps: '1.1.1.1.1.1.1.1.' },
  { id: 'low', mood: 'dark', player: 'keys', steps: 'x-----x---------' },
  { id: 'night', mood: 'dark', player: 'guitar', steps: '1.3.4.3.1.3.4.3.' },
  { id: 'fog', mood: 'dark', player: 'synth', steps: 'o-----------o---' },

  {
    id: 'floor',
    mood: 'driving',
    player: 'drums',
    steps: { [KICK]: 'X...X...X...X...', [CLAP]: '....x.......x...', [OPEN]: '..x...x...x...x.', [HAT]: 'o.o.o.o.o.o.o.o.' },
  },
  {
    id: 'rush',
    mood: 'driving',
    player: 'drums',
    steps: { [KICK]: 'X.x...x.X.x...x.', [SNARE]: '....X.......X..o', [HAT]: 'X.x.X.x.X.x.X.x.' },
  },
  { id: 'engine', mood: 'driving', player: 'bass', steps: '1-1-1-1-1-1-1-4-' },
  { id: 'gallop', mood: 'driving', player: 'bass', steps: '1-111-111-111-11' },
  { id: 'stabs', mood: 'driving', player: 'keys', steps: 'X..x..x.X..x..x.' },
  { id: 'wall', mood: 'driving', player: 'guitar', steps: 'X-x-x-x-X-x-x-x-', strum: true },
  { id: 'sparks', mood: 'driving', player: 'synth', steps: '1234123412341234' },
];
export type LibraryLoop = Steps;

/** The notes of a loop for a stretch of time; `chordAt` names the chord at a tick of it. */
export function notesOf({ player, steps, strum }: LibraryLoop, lengthTicks: number, chordAt: (tick: number) => string): PhraseNote[] {
  const stretch = { steps: Math.round(lengthTicks / STEP_TICKS) };
  return typeof steps === 'string'
    ? chordLine(steps, VOICES[player as keyof typeof VOICES], chordAt, { ...stretch, strum })
    : Object.entries(steps).flatMap(([pitch, line]) => drumLine(line, Number(pitch), stretch));
}
/** How long one clip of a loop is at the most: drums a bar, so that the beat maker opens it, the others four. */
export const lengthOf = ({ player }: LibraryLoop) => (player === 'drums' ? BAR : 4 * BAR);

/** A key by its tonic (pitch class), as projects name it. */
export interface SongKey {
  tonic: number;
  mode: 'major' | 'minor';
}
/** The major key with the same notes. */
export const scaleOf = ({ tonic, mode }: SongKey): number => (tonic + (mode === 'minor' ? 3 : 0)) % 12;

/** Semitones from one scale to another, up or down, whichever is nearer. */
export function shiftOf(from: number, to: number): number {
  const up = (((to - from) % 12) + 12) % 12;
  return up > 6 ? up - 12 : up;
}

/** Notes from one scale in another. */
export function inScale(notes: Loop['notes'], from: number, to: number): PhraseNote[] {
  const by = shiftOf(from, to);
  return notes.map((n) => ({ ...n, pitch: Math.max(0, Math.min(127, n.pitch + by)) }));
}

/** When the notes of a loop begin that plays over and over from tick 0, between two ticks. */
export function notesBetween(loop: Loop, from: number, to: number): PhraseNote[] {
  const out: PhraseNote[] = [];
  for (let pass = Math.max(0, Math.floor(from / loop.lengthTicks)); pass * loop.lengthTicks < to; pass++) {
    const start = pass * loop.lengthTicks;
    out.push(...loop.notes.filter((n) => start + n.tick >= from && start + n.tick < to).map((n) => ({ ...n, tick: start + n.tick })));
  }
  return out;
}
