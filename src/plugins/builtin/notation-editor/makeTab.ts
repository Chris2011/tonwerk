import { beatsOfBar, placeOnStrings, PPQ, snap, type ClipTab, type Note } from '@/plugin-api';
import type { TabNote } from './tabEdit';

/** Sixteenth notes: the grid notes played freely snap to. */
const GRID = PPQ / 4;

/**
 * A tab that sounds like these notes, on low frets as a beginner plays. `left` counts the notes no string has. `bars`:
 * how long each bar is, in ticks.
 */
export function makeTab(
  notes: readonly Readonly<Note>[],
  strings: Omit<ClipTab, 'measures'>,
  bars: readonly number[],
): { tab: ClipTab; left: number } {
  const timed = snap(
    notes.map(({ tick, durationTicks, pitch }) => ({ start: tick, end: tick + durationTicks, pitch })),
    GRID,
  );
  const open = strings.tuning.map((pitch) => pitch + strings.capo);
  let left = 0;
  let start = 0;
  /** The strings of the beat before, by pitch: a note that goes on stays on its string. */
  let held = new Map<number, number>();
  const measures = bars.map((length) => {
    const beats = beatsOfBar(timed, start, start + length, GRID).map(({ duration, dots, notes: written }) => {
      const tied: TabNote[] = written
        .filter((n) => n.tied && held.has(n.pitch))
        .map(({ pitch }) => {
          const string = held.get(pitch)!;
          return { string, fret: pitch - open[string]!, techniques: [{ type: 'tie' }] };
        });
      const fresh = written.filter((n) => !n.tied).map((n) => n.pitch);
      // a string that still sounds is not free
      const free = open.map((pitch, i) => (tied.some((n) => n.string === i) ? Infinity : pitch));
      const placed: TabNote[] = placeOnStrings(fresh, free);
      left += fresh.length - placed.length;
      const all = [...tied, ...placed].sort((a, b) => a.string - b.string);
      held = new Map(all.map((n) => [open[n.string]! + n.fret, n.string]));
      return { duration, dots, rest: !all.length, notes: all };
    });
    start += length;
    return { beats };
  });
  return { tab: { ...strings, measures }, left };
}
