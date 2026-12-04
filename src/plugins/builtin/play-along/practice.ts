/** Speed of a run as a factor: 25–100 % in steps of 5 %. alphaTab changes the tempo of the backing, never its pitch. */
export const SPEED = { min: 0.25, max: 1, step: 0.05 } as const;

/** The practice tools of one song; kept per song. */
export interface Practice {
  speed: number;
}
export const DEFAULT_PRACTICE: Practice = { speed: 1 };

/** A stored value made safe: unknown or out-of-range fields fall back, the speed snaps to its steps. */
export function checkedPractice(stored: Partial<Practice> | undefined): Practice {
  const speed = Number(stored?.speed);
  const snapped = Math.round(Math.round(speed / SPEED.step) * SPEED.step * 100) / 100;
  return { speed: Number.isFinite(speed) ? Math.min(SPEED.max, Math.max(SPEED.min, snapped)) : DEFAULT_PRACTICE.speed };
}
