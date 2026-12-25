import type { Articulation } from '@/plugin-api';

/** A note of a clip: ticks from the clip's start (960 a quarter note), MIDI pitch, velocity 1–127. */
export interface EditNote {
  tick: number;
  durationTicks: number;
  pitch: number;
  velocity: number;
  articulation?: Articulation;
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
/** The chosen notes changed, the others as they are. */
const change = (notes: readonly EditNote[], chosen: ReadonlySet<number>, fn: (n: EditNote) => EditNote) =>
  notes.map((n, i) => (chosen.has(i) ? fn(n) : n));

/** Moves the chosen notes by ticks and semitones; none goes before the clip or off the keyboard. */
export function moveNotes(notes: readonly EditNote[], chosen: ReadonlySet<number>, ticks: number, semitones: number): EditNote[] {
  const picked = notes.filter((_, i) => chosen.has(i));
  // together, so that a chord keeps its shape at the edges
  const by = Math.max(ticks, -Math.min(...picked.map((n) => n.tick)));
  const up = clamp(semitones, -Math.min(...picked.map((n) => n.pitch)), 127 - Math.max(...picked.map((n) => n.pitch)));
  return change(notes, chosen, (n) => ({ ...n, tick: n.tick + by, pitch: n.pitch + up }));
}

/** Makes the chosen notes longer or shorter, never shorter than `shortest`. */
export const resizeNotes = (notes: readonly EditNote[], chosen: ReadonlySet<number>, ticks: number, shortest: number): EditNote[] =>
  change(notes, chosen, (n) => ({ ...n, durationTicks: Math.max(shortest, n.durationTicks + ticks) }));

/** Puts the start of each chosen note on the grid (`snap` takes and gives ticks of the clip); lengths stay. */
export const quantiseNotes = (notes: readonly EditNote[], chosen: ReadonlySet<number>, snap: (tick: number) => number): EditNote[] =>
  change(notes, chosen, (n) => ({ ...n, tick: Math.max(0, snap(n.tick)) }));

/** All notes chosen, when none is: what tools work on. */
export const chosenOrAll = (notes: readonly EditNote[], chosen: ReadonlySet<number>): Set<number> =>
  chosen.size ? new Set(chosen) : new Set(notes.map((_, i) => i));

export const setVelocity = (notes: readonly EditNote[], chosen: ReadonlySet<number>, velocity: number): EditNote[] =>
  change(notes, chosen, (n) => ({ ...n, velocity: clamp(Math.round(velocity), 1, 127) }));

/** How the chosen notes are played; `normal` takes it away. */
export const setArticulation = (notes: readonly EditNote[], chosen: ReadonlySet<number>, how: Articulation | 'normal'): EditNote[] =>
  change(notes, chosen, (n) => {
    const { tick, durationTicks, pitch, velocity } = n;
    return { tick, durationTicks, pitch, velocity, ...(how !== 'normal' && { articulation: how }) };
  });

/** How the chosen notes are played, when all are played alike. */
export function articulationOf(notes: readonly EditNote[], chosen: ReadonlySet<number>): Articulation | 'normal' | undefined {
  const all = new Set(notes.filter((_, i) => chosen.has(i)).map((n) => n.articulation ?? 'normal'));
  return all.size === 1 ? [...all][0] : undefined;
}

/** The notes without the chosen ones. */
export const removeNotes = (notes: readonly EditNote[], chosen: ReadonlySet<number>): EditNote[] => notes.filter((_, i) => !chosen.has(i));

const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
/** C4 is middle C (60). */
export const noteName = (pitch: number): string => `${NAMES[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
export const isBlack = (pitch: number): boolean => NAMES[pitch % 12]!.length > 1;
