import { snapTick, type Grid } from './arrange';
import type { Timeline } from '@/plugin-api';

/** A key held down while recording: when (audio clock), how hard. */
export interface PlayedNote {
  pitch: number;
  velocity: number;
  on: number;
  off: number;
}

/**
 * Notes played live as notes of a clip: times on the audio clock become ticks counted from the clip's start. The song
 * began at `songTime` (audio clock) at `startTick`; what the player heard came `latency` later. Starts snap to the grid
 * when asked, lengths stay; a note played in the count-in begins with the clip.
 */
export function notesOf(
  played: readonly PlayedNote[],
  {
    songTime,
    startTick,
    latency,
    grid,
    timeline,
  }: { songTime: number; startTick: number; latency: number; grid: Grid; timeline: Timeline },
): { tick: number; durationTicks: number; pitch: number; velocity: number }[] {
  const start = timeline.ms(startTick);
  const tickAt = (time: number) => timeline.tick(Math.max(start, start + (time - latency - songTime) * 1000));
  return played.map(({ pitch, velocity, on, off }) => {
    const from = tickAt(on);
    const to = Math.max(tickAt(off), from + 1);
    const tick = Math.max(startTick, snapTick(from, grid, timeline));
    return { tick: Math.round(tick - startTick), durationTicks: Math.max(1, Math.round(to - from)), pitch, velocity };
  });
}
