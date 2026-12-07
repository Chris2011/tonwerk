import type { Target } from './targets';

/** Arrangement levels (MASTERPLAN 7.5c): 1 the easiest … 5 the part as written. */
export const LEVELS = [1, 2, 3, 4, 5] as const;
export type Level = (typeof LEVELS)[number];
export const ORIGINAL: Level = 5;

/** A run this good (accuracy) offers the next level. */
export const LEVEL_UP_ACCURACY = 0.9;

const pitchesOf = (target: Target): number[] =>
  target.kind === 'note' ? [target.pitch] : target.kind === 'chord' ? [...target.pitches].sort((a, b) => a - b) : [];

/** The same target with these pitches: a note for one, a chord for more; without the written frets (other notes). */
function withPitches(target: Target, pitches: number[]): Target {
  const { frets: _frets, ...rest } = target as Target & { frets?: unknown };
  const base = { id: rest.id, time: rest.time, duration: rest.duration, bar: rest.bar, section: rest.section };
  return pitches.length === 1 ? { ...base, kind: 'note', pitch: pitches[0]! } : { ...base, kind: 'chord', pitches };
}

/**
 * A part made easier, from the part itself (ADR-005: targets are data):
 *
 *   1  one note a bar – the lowest note of the bar's first target (its root, for a chord)
 *   2  every target as one note – its highest (the melody of a chord part)
 *   3  every target as a power chord – its lowest note and the fifth above when the chord has it, else that note
 *   4  every chord with at most three notes – the lowest three
 *   5  the part as written
 *
 * Drum hits stay as they are on every level (shortcut: no easier drum parts yet – kick and snare only, when
 * play-drums comes). The targets are numbered again from 0, as the engine wants them.
 */
export function arrange(targets: readonly Target[], level: Level): Target[] {
  if (level === ORIGINAL) {
    return [...targets];
  }
  const bars = new Set<number>();
  const arranged = targets.flatMap((target): Target[] => {
    const pitches = pitchesOf(target);
    if (!pitches.length) {
      return [target];
    }
    const low = pitches[0]!;
    switch (level) {
      case 1:
        if (bars.has(target.bar)) {
          return [];
        }
        bars.add(target.bar);
        return [withPitches(target, [low])];
      case 2:
        return [withPitches(target, [pitches.at(-1)!])];
      case 3:
        return [withPitches(target, pitches.some((p) => p - low === 7) ? [low, low + 7] : [low])];
      default:
        return [pitches.length > 3 ? withPitches(target, pitches.slice(0, 3)) : target];
    }
  });
  return arranged.map((target, id) => ({ ...target, id }));
}
