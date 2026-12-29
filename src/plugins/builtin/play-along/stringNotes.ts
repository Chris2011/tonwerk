import { placeOnStrings } from '@/plugin-api';
import type { Target } from './engine/targets';

/** A note on a string, for the views of stringed instruments (note highway, scrolling tab). */
export interface StringNote {
  id: string;
  target: number;
  string: number;
  fret: number;
  time: number;
  duration: number;
}

/** Every note on its string: where the tab plays it, else placed like a beginner plays it; off-instrument strings dropped. */
export function stringNotes(targets: readonly Target[], tuning: readonly number[]): StringNote[] {
  return targets.flatMap((target) => {
    const pitches = target.kind === 'note' ? [target.pitch] : target.kind === 'chord' ? target.pitches : [];
    const frets = target.frets ?? placeOnStrings(pitches, tuning);
    return frets
      .filter((f) => f.string < tuning.length)
      .map((f) => ({ id: `${target.id}-${f.string}`, target: target.id, ...f, time: target.time, duration: target.duration }));
  });
}

/** How a note looks by how it ended: theme colours for its box and its fret number. */
export const NOTE_LOOKS = {
  open: 'bg-info text-info-content',
  hit: 'bg-success text-success-content',
  wrong: 'bg-warning text-warning-content',
  missed: 'bg-base-content/20 text-base-content/60',
} as const;
