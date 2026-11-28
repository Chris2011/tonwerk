/** How close the string is, for colours: no sound, in tune, close (≤ 15 cents), far. */
export type TuneZone = 'silent' | 'inTune' | 'close' | 'far';

export function tuneZone(cents: number | null, inTune: boolean): TuneZone {
  if (cents === null) {
    return 'silent';
  }
  if (inTune) {
    return 'inTune';
  }
  return Math.abs(cents) <= 15 ? 'close' : 'far';
}

/** Theme colour classes per zone, for strokes and fills. */
export const ZONE_STROKES = {
  silent: 'stroke-base-content/30',
  inTune: 'stroke-success',
  close: 'stroke-warning',
  far: 'stroke-error',
} as const;
export const ZONE_FILLS = { silent: 'fill-base-content/30', inTune: 'fill-success', close: 'fill-warning', far: 'fill-error' } as const;
