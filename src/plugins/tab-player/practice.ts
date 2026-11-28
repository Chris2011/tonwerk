/** Playback speed as a factor: 25–150 % in steps of 5 %. alphaTab changes the tempo only, never the pitch. */
export const SPEED = { min: 0.25, max: 1.5, step: 0.05 } as const;

/** "Start slow, faster each pass": the speed of the next loop pass, 5 % up until `target`. */
export function nextSpeed(speed: number, target = 1): number {
  const next = Math.round((speed + SPEED.step) * 100) / 100;
  return Math.min(Math.max(speed, target), next);
}

/** A bar as alphaTab's master bar has it: its first tick and its length in ticks. */
export interface BarTicks {
  start: number;
  duration: number;
}

/** The ticks a loop from one bar to another plays, in either order, both bars included. */
export function loopTicks(bars: readonly BarTicks[], from: number, to: number): { startTick: number; endTick: number } {
  const first = bars[Math.min(from, to)]!;
  const last = bars[Math.max(from, to)]!;
  return { startTick: first.start, endTick: last.start + last.duration };
}
