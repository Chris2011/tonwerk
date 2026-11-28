/**
 * How a string (button, peg, string line) looks: one already held in tune, the one being tuned, or still open.
 * Tuned wins over being tuned, so the string turns green the moment it is done, not only after the next one.
 * One map for all string views, so they always agree.
 */
export const LOOKS = {
  active: { variant: 'primary', label: 'tuner.playString' },
  tuned: { variant: 'success', label: 'tuner.playStringTuned' },
  open: { variant: 'outline', label: 'tuner.playString' },
} as const;

export type StringState = keyof typeof LOOKS;

export function stringState(index: number, active: number | null, tuned: readonly number[]): StringState {
  if (tuned.includes(index)) {
    return 'tuned';
  }
  return index === active ? 'active' : 'open';
}

export const stringLook = (index: number, active: number | null, tuned: readonly number[]) => LOOKS[stringState(index, active, tuned)];
