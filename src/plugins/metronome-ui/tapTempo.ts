/** Tempo from taps: the average of the last intervals; a pause longer than this starts over. */
export const TAP_RESET_MS = 2000;
const TAPS_USED = 4;

/** Adds a tap at `time` (ms) to `taps`; returns the kept taps and the tempo in BPM once there are two. */
export function tapTempo(taps: readonly number[], time: number): { taps: number[]; bpm?: number } {
  const last = taps.at(-1);
  const kept = last !== undefined && time - last <= TAP_RESET_MS ? [...taps, time].slice(-(TAPS_USED + 1)) : [time];
  if (kept.length < 2) {
    return { taps: kept };
  }
  const average = (kept.at(-1)! - kept[0]!) / (kept.length - 1);
  return { taps: kept, bpm: Math.round(60000 / average) };
}
