/**
 * How a string (button, peg, string line) looks: the one being tuned, one already held in tune, or still open.
 * One map for all string views, so they always agree.
 */
export const LOOKS = {
  active: { variant: 'primary', label: 'tuner.playString', stroke: 'stroke-primary', width: 3, key: 'fill-primary' },
  tuned: { variant: 'success', label: 'tuner.playStringTuned', stroke: 'stroke-success', width: 2, key: 'fill-success' },
  open: { variant: 'outline', label: 'tuner.playString', stroke: 'stroke-neutral-content/70', width: 1.5, key: 'fill-base-content/60' },
} as const;

export function stringLook(index: number, active: number | null, tuned: readonly number[]) {
  return LOOKS[index === active ? 'active' : tuned.includes(index) ? 'tuned' : 'open'];
}
