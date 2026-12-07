/** The widest hit window (easy, ±200 ms): the timing chart spans it. */
export const TIMING_RANGE_MS = 200;
/** One bar of the timing chart covers this many ms. */
export const TIMING_BIN_MS = 20;

export interface TimingBin {
  /** Middle of the bin, ms: < 0 early, > 0 late. */
  at: number;
  count: number;
}

/**
 * How early or late the hits of a run were, as a histogram for the timing chart: bins of TIMING_BIN_MS around 0, from
 * -TIMING_RANGE_MS to +TIMING_RANGE_MS (a slower run's offsets may fall outside: they count in the outer bins).
 */
export function timingBins(offsets: readonly number[]): TimingBin[] {
  const half = Math.round(TIMING_RANGE_MS / TIMING_BIN_MS);
  const bins = Array.from({ length: 2 * half + 1 }, (_, i) => ({ at: (i - half) * TIMING_BIN_MS, count: 0 }));
  for (const offset of offsets) {
    const i = Math.min(2 * half, Math.max(0, Math.round(offset / TIMING_BIN_MS) + half));
    bins[i]!.count++;
  }
  return bins;
}

/** The mean offset of the hits, ms (< 0 early on average), rounded; 0 without hits. */
export const meanOffset = (offsets: readonly number[]) =>
  offsets.length ? Math.round(offsets.reduce((sum, offset) => sum + offset, 0) / offsets.length) : 0;
