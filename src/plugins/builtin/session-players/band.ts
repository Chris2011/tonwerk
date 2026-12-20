import { chordLine, drumLine, GM_DRUMS, STEP_TICKS, type PhraseNote } from '@/plugin-api';

/** Who plays, on which sound. */
export const PLAYERS = {
  drums: { icon: '🥁', instrumentId: GM_DRUMS },
  bass: { icon: '🎸', instrumentId: 'sounds.bass' },
  keys: { icon: '🎹', instrumentId: 'sounds.piano' },
} as const;
export type PlayerId = keyof typeof PLAYERS;
export const PLAYER_IDS = Object.keys(PLAYERS) as PlayerId[];

/** How one of them plays a part of the song; kept with the clip it made. */
export interface How {
  player: PlayerId;
  style: StyleId;
  /** 0 soft … 1 loud. */
  loud: number;
  /** 0 plain … 1 busy. */
  busy: number;
  /** The drummer leads on to the next part. */
  fills: boolean;
  /** 0 straight … 1 a triplet feel. */
  swing: number;
  /** 0 right on the beat … 1 laid back. */
  feel: number;
}

const [KICK, SNARE, HAT, OPEN, LOW_TOM, CRASH, HIGH_TOM, RIDE] = [36, 38, 42, 46, 45, 49, 50, 51] as const;
type Drums = Readonly<Record<number, string>>;

interface Style {
  bpm: number;
  /** Swing to begin with, and which notes it makes late: every second eighth or sixteenth. */
  swing: number;
  swings: 8 | 16;
  /** Three ways to play it, from plain to busy: lines of steps (`src/theory/phrase.ts`). */
  drums: readonly [Drums, Drums, Drums];
  bass: readonly [string, string, string];
  keys: readonly [string, string, string];
}

export const STYLES = {
  pop: {
    bpm: 110,
    swing: 0,
    swings: 16,
    drums: [
      { [KICK]: 'x.......x.......', [SNARE]: '....x.......x...', [HAT]: 'x...x...x...x...' },
      { [KICK]: 'x.....x.x.......', [SNARE]: '....x.......x...', [HAT]: 'x.o.x.o.x.o.x.o.' },
      { [KICK]: 'x..x..x.x..x..x.', [SNARE]: '....x..o....x..o', [HAT]: 'xoxoxoxoxoxoxo..', [OPEN]: '..............x.' },
    ],
    bass: ['1-------1-------', '1-----1-1---3-1-', '1.1.4.1.1.3.4.a.'],
    keys: ['x---------------', 'x-------x-------', 'X---x-x---x-x---'],
  },
  rock: {
    bpm: 120,
    swing: 0,
    swings: 16,
    drums: [
      { [KICK]: 'x.......x.......', [SNARE]: '....X.......X...', [HAT]: 'x...x...x...x...' },
      { [KICK]: 'X.......x.x.....', [SNARE]: '....X.......X...', [HAT]: 'x.x.x.x.x.x.x.x.' },
      { [KICK]: 'X.x...x.x.x...x.', [SNARE]: '....X..o.o..X..o', [HAT]: 'X.x.X.x.X.x.X...', [OPEN]: '..............x.' },
    ],
    bass: ['1-------1-------', '1-1-1-1-1-1-1-1-', '1-1-4-1-1-1-3-a-'],
    keys: ['x---------------', 'X-------x-------', 'X-x-x-x-X-x-x-x-'],
  },
  ballad: {
    bpm: 72,
    swing: 0,
    swings: 16,
    drums: [
      { [KICK]: 'x...............', [SNARE]: '........x.......', [HAT]: 'x...x...x...x...' },
      { [KICK]: 'x.......x.......', [SNARE]: '....x.......x...', [HAT]: 'x.o.x.o.x.o.x.o.' },
      { [KICK]: 'x.....x.x.....x.', [SNARE]: '....x.......x..o', [HAT]: 'xoxoxoxoxoxoxoxo' },
    ],
    bass: ['1---------------', '1-------3-------', '1---3---4---3-a-'],
    keys: ['x---------------', 'x-------1-2-3-4-', '1-3-4-3-2-3-4-3-'],
  },
  funk: {
    bpm: 100,
    swing: 0.2,
    swings: 16,
    drums: [
      { [KICK]: 'x.....x...x.....', [SNARE]: '....X.......X...', [HAT]: 'x.x.x.x.x.x.x.x.' },
      { [KICK]: 'x..x..x...x..x..', [SNARE]: '....X..o.o..X...', [HAT]: 'x.xxx.x.x.xxx.x.' },
      { [KICK]: 'X..x..x..xx..x..', [SNARE]: '....X..o.o..X.oo', [HAT]: 'xoxoxoxoxoxoxo..', [OPEN]: '..............x.' },
    ],
    bass: ['1.....1...3.....', '1..1..4...1..3..', '1..11.4..1.3.4a.'],
    keys: ['..x.....x.......', 'x..x..x.....x...', 'x..x.x..xx..x.x.'],
  },
  swing: {
    bpm: 130,
    swing: 1,
    swings: 8,
    drums: [
      { [KICK]: 'o...............', [HAT]: '....x.......x...', [RIDE]: 'x...x...x...x...' },
      { [KICK]: 'o...o...o...o...', [HAT]: '....x.......x...', [RIDE]: 'x...x.x.x...x.x.' },
      { [KICK]: 'o...o...o...o.x.', [SNARE]: '......o.......o.', [HAT]: '....x.......x...', [RIDE]: 'X...x.x.X...x.x.' },
    ],
    bass: ['1-------3-------', '1---2---3---a---', '1---2-1-3---4-a-'],
    keys: ['x-----------....', 'x-----x-........', '..x-..x...x-..x.'],
  },
} as const satisfies Record<string, Style>;
export type StyleId = keyof typeof STYLES;

/** The last half bar before the next part, from plain to busy. */
const FILLS: readonly [Drums, Drums, Drums] = [
  { [SNARE]: 'x...x.x.' },
  { [SNARE]: 'x.xx....', [HIGH_TOM]: '....xx..', [LOW_TOM]: '......xX' },
  { [SNARE]: 'xxxx..x.', [HIGH_TOM]: '....xx..', [LOW_TOM]: '.......X' },
];
const FILL_STEPS = 8;

/** How they play when nothing was said yet. */
export const firstHow = (player: PlayerId, style: StyleId = 'pop'): How => ({
  player,
  style,
  loud: 0.6,
  busy: 0.5,
  fills: true,
  swing: STYLES[style].swing,
  feel: 0,
});

/** Ticks a swung note is late at the most: to the last third of its beat (eighths) or half beat (sixteenths). */
const LATE = { 8: 160, 16: 80 } as const;
/** Ticks behind the beat at the most. */
const LAID_BACK = 40;
/** From this loudness on a part begins with a crash. */
const CRASHES = 0.7;

/** A little louder or softer from note to note, as hands are – always the same at the same place. */
const human = (n: PhraseNote) => ((((n.tick / STEP_TICKS) * 7 + n.pitch * 13 + 1) * 16807) % 2147483647) % 13;

/** What a player plays for a part of the song: `chordAt` names the chord at a tick of it, `perBar` the steps of a bar. */
export function play(how: How, lengthTicks: number, perBar: number, chordAt: (tick: number) => string): PhraseNote[] {
  const style: Style = STYLES[how.style] ?? STYLES.pop;
  const level = how.busy < 0.34 ? 0 : how.busy < 0.67 ? 1 : 2;
  const steps = Math.ceil(lengthTicks / STEP_TICKS);
  const lines = (drums: Drums, stretch: { steps: number; perBar: number }) =>
    Object.entries(drums).flatMap(([pitch, line]) => drumLine(line, Number(pitch), stretch));
  let notes: PhraseNote[];
  if (how.player === 'drums') {
    notes = lines(style.drums[level], { steps, perBar });
    const from = steps - FILL_STEPS;
    if (how.fills && from >= FILL_STEPS) {
      notes = notes.filter((n) => n.pitch === KICK || n.tick < from * STEP_TICKS);
      notes.push(
        ...lines(FILLS[level], { steps: FILL_STEPS, perBar: FILL_STEPS }).map((n) => ({ ...n, tick: n.tick + from * STEP_TICKS })),
      );
    }
    if (how.loud >= CRASHES) {
      notes.push({ tick: 0, durationTicks: STEP_TICKS, pitch: CRASH, velocity: 100 });
    }
  } else {
    notes = chordLine(style[how.player][level], how.player, chordAt, { steps, perBar });
  }
  const gain = 0.55 + 0.6 * how.loud;
  return notes
    .map((n) => {
      const step = Math.round(n.tick / STEP_TICKS);
      const swung = style.swings === 8 ? step % 4 === 2 : step % 2 === 1;
      const late = Math.round((swung ? how.swing * LATE[style.swings] : 0) + how.feel * LAID_BACK);
      return {
        ...n,
        tick: n.tick + late,
        durationTicks: Math.max(1, Math.min(n.durationTicks, lengthTicks - n.tick - late)),
        velocity: Math.max(1, Math.min(127, Math.round(n.velocity * gain) + human(n) - 6)),
      };
    })
    .filter((n) => n.tick < lengthTicks)
    .sort((a, b) => a.tick - b.tick || a.pitch - b.pitch);
}
