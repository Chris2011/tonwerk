import { PPQ } from '@/plugin-api';

/** A note of a drum clip: its pitch names the drum (General MIDI), ticks count from the start of the clip. */
export interface DrumNote {
  tick: number;
  durationTicks: number;
  pitch: number;
  velocity: number;
}

/** A step: a sixteenth note. */
export const STEP = PPQ / 4;

/** The rows of the grid. `pitches`: the drum it plays first, then others it stands for; `basic`: shown in simple mode. */
export const ROWS = [
  { id: 'kick', pitches: [36, 35], basic: true },
  { id: 'snare', pitches: [38, 40], basic: true },
  { id: 'clap', pitches: [39], basic: true },
  { id: 'hat', pitches: [42, 44], basic: true },
  { id: 'openHat', pitches: [46], basic: true },
  { id: 'highTom', pitches: [50, 48], basic: false },
  { id: 'lowTom', pitches: [45, 47, 43, 41], basic: false },
  { id: 'ride', pitches: [51, 59, 53], basic: false },
  { id: 'crash', pitches: [49, 57, 55, 52], basic: false },
] as const;
export type Row = (typeof ROWS)[number];

/** How hard a step is played. */
export const STROKES = { soft: 60, normal: 100, accent: 125 } as const;
export type Stroke = keyof typeof STROKES;

const stepOf = (note: DrumNote) => Math.round(note.tick / STEP);
const plays = (row: Row, note: DrumNote) => (row.pitches as readonly number[]).includes(note.pitch);

/** The note of a row on a step, also one that lies a little beside it (swing, played by hand). */
export const noteAt = (notes: readonly DrumNote[], row: Row, step: number): DrumNote | undefined =>
  notes.find((n) => plays(row, n) && stepOf(n) === step);

/** The stroke a velocity is nearest to. */
export function strokeOf(velocity: number): Stroke {
  return velocity < 80 ? 'soft' : velocity < 113 ? 'normal' : 'accent';
}

/** How far every second step comes late (0 … 100 %; 100: a triplet feel). */
const SWING_TICKS = STEP / 3;
const late = (step: number, swing: number) => (step % 2 ? Math.round((swing / 100) * SWING_TICKS) : 0);

/** The swing the notes have: how late their second steps are, on the average. */
export function swingOf(notes: readonly DrumNote[]): number {
  const offs = notes.filter((n) => stepOf(n) % 2).map((n) => n.tick - stepOf(n) * STEP);
  return offs.length ? Math.max(0, Math.min(100, Math.round((offs.reduce((a, b) => a + b, 0) / offs.length / SWING_TICKS) * 100))) : 0;
}

/** A note on a step, over before the next one: else the last of a bar would make the clip longer. */
const onStep = (step: number, swing: number) => ({ tick: step * STEP + late(step, swing), durationTicks: STEP - late(step, swing) });

/** The notes with their second steps late by `swing`; the others stay where they are. */
export const withSwing = (notes: readonly DrumNote[], swing: number): DrumNote[] =>
  notes.map((n) => (stepOf(n) % 2 ? { ...n, ...onStep(stepOf(n), swing) } : { ...n }));

/** A tap on a step: sets it, plays it with another stroke, or – the same stroke again – clears it. */
export function tapStep(notes: readonly DrumNote[], row: Row, step: number, stroke: Stroke, swing: number): DrumNote[] {
  const there = noteAt(notes, row, step);
  const rest = notes.filter((n) => !(plays(row, n) && stepOf(n) === step));
  return there && strokeOf(there.velocity) === stroke
    ? rest
    : [...rest, { ...onStep(step, swing), pitch: row.pitches[0], velocity: STROKES[stroke] }];
}

/** The notes for another length (steps): longer, what there is comes again; shorter, the rest goes. */
export function withLength(notes: readonly DrumNote[], from: number, to: number): DrumNote[] {
  const out: DrumNote[] = [];
  for (let start = 0; start < to; start += from) {
    out.push(...notes.filter((n) => start + stepOf(n) < to).map((n) => ({ ...n, tick: n.tick + start * STEP })));
  }
  return out;
}

/** The last half bar of a beat with a fill: snare and toms lead on to what comes next, the kick goes on. */
const FILL = { snare: 'x.xx....', highTom: '....xx..', lowTom: '......xX' };
export function withFill(notes: readonly DrumNote[], lengthTicks: number): DrumNote[] {
  const from = Math.round(lengthTicks / STEP) - 8;
  if (from < 0) {
    return [...notes];
  }
  const swing = swingOf(notes);
  const kick = ROWS.find((r) => r.id === 'kick')!;
  const fill = ROWS.flatMap((row) =>
    [...((FILL as Partial<Record<Row['id'], string>>)[row.id] ?? '')].flatMap((c, i) =>
      c === '.' ? [] : tapStep([], row, from + i, c === 'X' ? 'accent' : 'normal', swing),
    ),
  );
  return [...notes.filter((n) => stepOf(n) < from || plays(kick, n)), ...fill];
}

/** Beats to begin with: a step a character – `x` played, `o` soft, `X` accent. */
export const BEATS = [
  { id: 'rock', icon: '🎸', bpm: 112, swing: 0, rows: { kick: 'x.......x.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' } },
  { id: 'hiphop', icon: '🎤', bpm: 88, swing: 55, rows: { kick: 'X......x..x.....', snare: '....X..o....X..o', hat: 'x.x.x.x.x.x.x.xx' } },
  {
    id: 'house',
    icon: '🪩',
    bpm: 124,
    swing: 0,
    rows: { kick: 'X...X...X...X...', clap: '....x.......x...', hat: 'o.o.o.o.o.o.o.o.', openHat: '..x...x...x...x.' },
  },
  { id: 'empty', icon: '⬜', bpm: 100, swing: 0, rows: {} },
] as const satisfies readonly { id: string; icon: string; bpm: number; swing: number; rows: Partial<Record<Row['id'], string>> }[];
export type Beat = (typeof BEATS)[number];

/** The notes of a beat, one bar. */
export function notesOf({ rows, swing }: Beat): DrumNote[] {
  const strokes: Record<string, Stroke> = { x: 'normal', o: 'soft', X: 'accent' };
  return ROWS.flatMap((row) =>
    [...((rows as Partial<Record<Row['id'], string>>)[row.id] ?? '')].flatMap((c, step) =>
      strokes[c] ? tapStep([], row, step, strokes[c], swing) : [],
    ),
  );
}
