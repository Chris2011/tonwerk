/**
 * How a string (button, peg, string line) looks: the one being tuned, one already held in tune, or still open.
 * One map for all string views, so they always agree.
 */
export const LOOKS = {
  active: { variant: 'primary', label: 'tuner.playString' },
  tuned: { variant: 'success', label: 'tuner.playStringTuned' },
  open: { variant: 'outline', label: 'tuner.playString' },
} as const;

export type StringState = keyof typeof LOOKS;

export function stringState(index: number, active: number | null, tuned: readonly number[]): StringState {
  if (index === active) {
    return 'active';
  }
  return tuned.includes(index) ? 'tuned' : 'open';
}

export const stringLook = (index: number, active: number | null, tuned: readonly number[]) => LOOKS[stringState(index, active, tuned)];
