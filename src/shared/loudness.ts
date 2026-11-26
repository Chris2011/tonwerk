/**
 * Makes sounds about equally loud: recordings and computed tones are brought to the same average level of their
 * first second, but never above a peak that leaves headroom (a limiter catches the rest).
 */
export const TARGET_RMS = 0.08;
export const PEAK_LIMIT = 0.6;

/**
 * `peakLimit`: recordings keep their headroom; computed tones that start with a short burst the limiter may
 * catch (a pluck) can be levelled by their average with a higher limit.
 */
export function levelGain(samples: ArrayLike<number>, sampleRate: number, peakLimit = PEAK_LIMIT): number {
  const n = Math.min(samples.length, sampleRate);
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const v = samples[i]!;
    sum += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  const rms = Math.sqrt(sum / Math.max(1, n));
  if (rms === 0 || peak === 0) {
    return 1;
  }
  return Math.min(TARGET_RMS / rms, peakLimit / peak);
}
