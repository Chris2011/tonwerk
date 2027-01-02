import type { Note, Timeline } from '@/plugin-api';
import type { Heard, HowToHear } from './notes';

/** What can be heard: its range, whether it plays one note at a time, its General MIDI sound, and whether it has tabs. */
export const INSTRUMENTS = {
  guitar: { icon: '🎸', low: 40, high: 88, single: false, gmProgram: 25, tab: true },
  bass: { icon: '🎵', low: 28, high: 67, single: true, gmProgram: 33, tab: true },
  ukulele: { icon: '🌴', low: 60, high: 93, single: false, gmProgram: 24, tab: true },
  piano: { icon: '🎹', low: 21, high: 108, single: false, gmProgram: 0, tab: false },
  // sung, blown or bowed; a flute plays it back
  voice: { icon: '🎤', low: 36, high: 96, single: true, gmProgram: 73, tab: false },
} as const satisfies Record<string, Pick<HowToHear, 'low' | 'high' | 'single'> & { icon: string; gmProgram: number; tab: boolean }>;
export type Instrument = keyof typeof INSTRUMENTS;

/** A clip of whole bars with the notes heard, or none without notes. `atMs`: song time the sound begins at; `step`: ticks notes snap to. */
export function clipOf(heard: readonly Heard[], atMs: number, timeline: Timeline, step?: number) {
  const snapped = (tick: number) => (step ? Math.round(tick / step) * step : Math.round(tick));
  const tickAt = (seconds: number) => snapped(timeline.tick(atMs + seconds * 1000));
  const notes: Note[] = [];
  const last = new Map<number, Note>();
  for (const { start, end, pitch, level } of heard) {
    const tick = tickAt(start);
    const before = last.get(pitch);
    if (before?.tick === tick) {
      continue;
    }
    if (before) {
      before.durationTicks = Math.min(before.durationTicks, tick - before.tick);
    }
    const note = {
      tick,
      durationTicks: Math.max(step ?? 1, tickAt(end) - tick),
      pitch,
      velocity: Math.round(Math.min(120, 40 + 90 * level)),
    };
    last.set(pitch, note);
    notes.push(note);
  }
  if (!notes.length) {
    return undefined;
  }
  const startTick = timeline.barStart(timeline.bar(Math.min(...notes.map((n) => n.tick))));
  const end = Math.max(...notes.map((n) => n.tick + n.durationTicks));
  const lengthTicks = timeline.barStart(timeline.bar(end - 1) + 1) - startTick;
  return { startTick, lengthTicks, notes: notes.map((n) => ({ ...n, tick: n.tick - startTick })) };
}
