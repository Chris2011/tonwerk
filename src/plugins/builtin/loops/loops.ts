import { GM_DRUMS, PPQ } from '@/plugin-api';

/** A step: a sixteenth note; 16 a bar (4/4). */
const STEP = PPQ / 4;
const BAR = 16 * STEP;

export interface LoopNote {
  tick: number;
  durationTicks: number;
  pitch: number;
  velocity: number;
}
/** What plays a loop, and where it goes: a track with this sound. */
export const PLAYERS = {
  drums: { icon: '🥁', instrumentId: GM_DRUMS },
  bass: { icon: '🎚️', instrumentId: 'sounds.bass' },
  keys: { icon: '🎹', instrumentId: 'sounds.piano' },
  guitar: { icon: '🎸', instrumentId: 'sounds.guitar' },
  synth: { icon: '🎛️', instrumentId: 'instruments-basic.synth' },
} as const;
export type Player = keyof typeof PLAYERS;

/** A loop ready to play or to lay out. */
export interface Loop {
  id: string;
  instrumentId: string;
  drums: boolean;
  lengthTicks: number;
  notes: readonly Readonly<LoopNote>[];
}

type Chord = readonly [root: number, quality: 'major' | 'minor'];
const [C, Dm, Em, F, G, Am]: Chord[] = [
  [0, 'major'],
  [2, 'minor'],
  [4, 'minor'],
  [5, 'major'],
  [7, 'major'],
  [9, 'minor'],
];

/**
 * Four bars of chords for each mood, in C major or A minor. All its loops play them, so they go together; and as all
 * chords are of the same scale, loops of another mood fit as well where the chords may change (another part).
 */
export const MOODS = {
  happy: { bpm: 112, chords: [C!, G!, Am!, F!] },
  calm: { bpm: 80, chords: [F!, C!, G!, Am!] },
  dark: { bpm: 92, chords: [Am!, F!, Dm!, Em!] },
  driving: { bpm: 128, chords: [Am!, G!, F!, G!] },
} as const satisfies Record<string, { bpm: number; chords: readonly Chord[] }>;
export type Mood = keyof typeof MOODS;

interface Steps {
  id: string;
  mood: Mood;
  player: Player;
  /**
   * One bar, a character a step: `x` the chord (or drum), `X` accented, `o` soft, `1`–`4` a note of the chord from the
   * bottom up, `-` the note before goes on, `.` rest. Drums: a line for each drum, by its General MIDI note.
   */
  steps: string | Readonly<Record<number, string>>;
  /** The chord one string after the other, as a hand does. */
  strum?: boolean;
}
const [KICK, SNARE, CLAP, HAT, OPEN] = [36, 38, 39, 42, 46] as const;

/** The loops of the app: written for Tonwerk, free to use (CC0). */
const LIBRARY: readonly Steps[] = [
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

const LOUD: Record<string, number> = { X: 115, x: 92, o: 62 };
/** Strings of a strummed chord sound this long one after the other. */
const STRUM_TICKS = 14;

/** The notes of a chord for each player: up the chord for `1`–`4`, and all it plays at once for `x`. */
function voiced(player: Player, [root, quality]: Chord): { single: number[]; all: number[] } {
  const third = quality === 'major' ? 4 : 3;
  /** The lowest note of this pitch class from `low` on. */
  const from = (low: number, pc: number) => low + ((((pc - low) % 12) + 12) % 12);
  if (player === 'bass' || player === 'guitar') {
    // from the root: a bass, and a guitar with root, fifth, octave, third
    const r = from(player === 'bass' ? 31 : 43, root);
    return player === 'bass'
      ? { single: [r, r + third, r + 7, r + 12], all: [r] }
      : { single: [r, r + 7, r + 12, r + 12 + third], all: [r, r + 7, r + 12, r + 12 + third, r + 19] };
  }
  // a hand that stays where it is: the notes of the chord nearest to each other
  const all = [0, third, 7].map((i) => from(player === 'keys' ? 55 : 60, root + i)).sort((a, b) => a - b);
  return { single: [...all, all[0]! + 12], all };
}

/** What a line of steps plays: which character, when, how long. */
function read(line: string): { char: string; step: number; length: number }[] {
  return [...line].flatMap((char, step) => {
    if (char === '.' || char === '-') {
      return [];
    }
    const held = /^-*/.exec(line.slice(step + 1))![0].length;
    return [{ char, step, length: held + 1 }];
  });
}

function notesOf({ mood, player, steps, strum }: Steps): LoopNote[] {
  if (typeof steps !== 'string') {
    return Object.entries(steps).flatMap(([pitch, line]) =>
      read(line).map(({ char, step }) => ({ tick: step * STEP, durationTicks: STEP, pitch: Number(pitch), velocity: LOUD[char]! })),
    );
  }
  return MOODS[mood].chords.flatMap((chord, bar) => {
    const { single, all } = voiced(player, chord);
    return read(steps).flatMap(({ char, step, length }) => {
      const pitches = char in LOUD ? all : [single[Number(char) - 1]!];
      return pitches.map((pitch, i) => {
        const late = strum ? i * STRUM_TICKS : 0;
        return {
          tick: bar * BAR + step * STEP + late,
          durationTicks: length * STEP - late,
          pitch,
          // single notes: the beats a little louder
          velocity: LOUD[char] ?? (step % 4 ? 80 : 94),
        };
      });
    });
  });
}

export const LOOPS = LIBRARY.map((steps) => ({
  id: steps.id,
  mood: steps.mood,
  player: steps.player,
  instrumentId: PLAYERS[steps.player].instrumentId as string,
  drums: steps.player === 'drums',
  lengthTicks: steps.player === 'drums' ? BAR : BAR * MOODS[steps.mood].chords.length,
  notes: notesOf(steps),
})) satisfies Loop[];
export type LibraryLoop = (typeof LOOPS)[number];

/** A key by its tonic (pitch class), as projects name it. */
export interface SongKey {
  tonic: number;
  mode: 'major' | 'minor';
}
/** The major key with the same notes: where a loop in C major or A minor has to go. */
export const scaleOf = ({ tonic, mode }: SongKey): number => (tonic + (mode === 'minor' ? 3 : 0)) % 12;

/** A loop from one scale in another, up or down, whichever is nearer. Drums stay. */
export function inScale<T extends Loop>(loop: T, from: number, to: number): T {
  const up = (((to - from) % 12) + 12) % 12;
  const by = up > 6 ? up - 12 : up;
  return loop.drums || !by ? loop : { ...loop, notes: loop.notes.map((n) => ({ ...n, pitch: Math.max(0, Math.min(127, n.pitch + by)) })) };
}

export interface LoopClip {
  id?: string;
  name?: string;
  startTick: number;
  lengthTicks: number;
  notes: readonly Readonly<LoopNote>[];
}
/** What is left of a clip between two ticks of the song, if anything. */
function cut(clip: LoopClip, from: number, to: number): LoopClip[] {
  const start = Math.max(from, clip.startTick);
  const end = Math.min(to, clip.startTick + clip.lengthTicks);
  if (end <= start) {
    return [];
  }
  const [skip, lengthTicks] = [start - clip.startTick, end - start];
  if (!skip && lengthTicks === clip.lengthTicks) {
    return [clip];
  }
  const notes = clip.notes
    .filter((n) => n.tick >= skip && n.tick < skip + lengthTicks)
    .map((n) => ({ ...n, tick: n.tick - skip, durationTicks: Math.min(n.durationTicks, skip + lengthTicks - n.tick) }));
  // the first piece stays the clip it was
  return [{ ...clip, id: skip ? undefined : clip.id, startTick: start, lengthTicks, notes }];
}

/**
 * The clips of a track with a loop over and over from `start` to `end`. Other loops there give way; undefined when
 * something else lies there (notes someone played).
 */
export function lay(
  clips: readonly LoopClip[],
  loop: Loop & { name: string },
  start: number,
  end: number,
  isLoop: (clip: LoopClip) => boolean,
): LoopClip[] | undefined {
  if (clips.some((c) => !isLoop(c) && c.startTick < end && c.startTick + c.lengthTicks > start)) {
    return undefined;
  }
  const kept = clips.flatMap((c) => (isLoop(c) ? [...cut(c, 0, start), ...cut(c, end, Infinity)] : [c]));
  const laid: LoopClip[] = [];
  for (let at = start; at < end; at += loop.lengthTicks) {
    laid.push(...cut({ name: loop.name, startTick: at, lengthTicks: loop.lengthTicks, notes: loop.notes }, start, end));
  }
  return [...kept, ...laid].sort((a, b) => a.startTick - b.startTick);
}

/** When the notes of a loop begin that plays over and over from tick 0, between two ticks. */
export function notesBetween(loop: Loop, from: number, to: number): LoopNote[] {
  const out: LoopNote[] = [];
  for (let pass = Math.max(0, Math.floor(from / loop.lengthTicks)); pass * loop.lengthTicks < to; pass++) {
    const start = pass * loop.lengthTicks;
    out.push(...loop.notes.filter((n) => start + n.tick >= from && start + n.tick < to).map((n) => ({ ...n, tick: start + n.tick })));
  }
  return out;
}
