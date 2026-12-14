/** The highest sample of some audio, over all channels (0 … 1, and more when it clips). */
export function peakOf(channels: readonly Float32Array[]): number {
  let peak = 0;
  for (const channel of channels) {
    for (const v of channel) {
      peak = Math.max(peak, Math.abs(v));
    }
  }
  return peak;
}

/** The gain (dB) that brings a peak to `targetDb`; 0 for silence. */
export const normaliseDb = (peak: number, targetDb: number): number => (peak > 0 ? targetDb - 20 * Math.log10(peak) : 0);

/**
 * Where there is sound in some audio, as frame ranges: louder than `thresholdDb` somewhere in each block of 10 ms,
 * pauses shorter than `minSilenceMs` closed, and `padMs` kept around each so nothing begins or ends too sharp.
 */
export function soundRanges(
  channels: readonly Float32Array[],
  rate: number,
  { thresholdDb = -50, minSilenceMs = 250, padMs = 20 } = {},
): { start: number; end: number }[] {
  const frames = channels[0]?.length ?? 0;
  const block = Math.max(1, Math.round(rate / 100));
  const threshold = 10 ** (thresholdDb / 20);
  const loud: { start: number; end: number }[] = [];
  for (let at = 0; at < frames; at += block) {
    const end = Math.min(frames, at + block);
    if (peakOf(channels.map((c) => c.subarray(at, end))) >= threshold) {
      const last = loud.at(-1);
      if (last && at - last.end < (minSilenceMs / 1000) * rate) {
        last.end = end;
      } else {
        loud.push({ start: at, end });
      }
    }
  }
  const pad = Math.round((padMs / 1000) * rate);
  return loud.map(({ start, end }) => ({ start: Math.max(0, start - pad), end: Math.min(frames, end + pad) }));
}
