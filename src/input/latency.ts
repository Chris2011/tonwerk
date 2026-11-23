/**
 * Round-trip latency from a recording: Tonwerk plays short clicks through the speaker and records the
 * microphone; for each click the recording is cross-correlated with the click's known shape, and the lag of
 * the best match is that click's delay. The median of the clear matches is the latency. Pure functions.
 */

/** How far after a click its echo is searched (s): more than any real speaker → microphone path. Clicks are played
 * further apart than this. */
export const MAX_DELAY_S = 0.5;
/** Correlation a match needs to count (0 … 1); short windows of plain noise reach about 0.45. */
const MIN_STRENGTH = 0.6;
/** The first lag this close to the best one wins, so a later click inside the window is never taken. */
const FIRST_OF_BEST = 0.85;

/** The click: 3 ms of a 2 kHz tone under a smooth window – short, but with enough energy to find. */
export function clickTemplate(sampleRate: number): Float32Array {
  const length = Math.round(0.003 * sampleRate);
  return Float32Array.from({ length }, (_, i) => Math.sin((2 * Math.PI * 2000 * i) / sampleRate) * Math.sin((Math.PI * i) / length) ** 2);
}

export interface Match {
  /** Delay after the click's start, in samples. */
  lag: number;
  /** Normalised correlation, 0 … 1. */
  strength: number;
}

/**
 * Match of `template` in `recording` at lags 0 … `maxLag` after `start`: the earliest lag that comes close to
 * the best correlation (the next click may already be inside the window, and it is just as strong).
 */
export function findClick(recording: ArrayLike<number>, start: number, template: Float32Array, maxLag: number): Match | null {
  const n = template.length;
  const templateEnergy = template.reduce((sum, v) => sum + v * v, 0);
  let windowEnergy = 0;
  for (let i = 0; i < n && start + i < recording.length; i++) {
    windowEnergy += recording[start + i]! ** 2;
  }
  const strengths: number[] = [];
  for (let lag = 0; lag <= maxLag && start + lag + n <= recording.length; lag++) {
    const at = start + lag;
    let dot = 0;
    for (let i = 0; i < n; i++) {
      dot += template[i]! * recording[at + i]!;
    }
    strengths.push(windowEnergy > 0 ? Math.abs(dot) / Math.sqrt(templateEnergy * windowEnergy) : 0);
    // Slide the energy window one sample on.
    windowEnergy += (recording[at + n] ?? 0) ** 2 - recording[at]! ** 2;
  }
  if (!strengths.length) {
    return null;
  }
  const best = Math.max(...strengths);
  let lag = strengths.findIndex((v) => v >= FIRST_OF_BEST * best);
  // Up to the top of that peak.
  while (lag + 1 < strengths.length && strengths[lag + 1]! > strengths[lag]!) {
    lag++;
  }
  return { lag, strength: strengths[lag]! };
}

/**
 * Latency in milliseconds from a recording and the sample positions where the clicks were played, or null
 * when fewer than half of the clicks were heard (headphones on, speaker off or too quiet).
 */
export function measureLatency(recording: ArrayLike<number>, sampleRate: number, clickStarts: readonly number[]): number | null {
  const template = clickTemplate(sampleRate);
  const maxLag = Math.round(MAX_DELAY_S * sampleRate);
  // Each click's window ends before the next click is played, so another click's echo can never be in it.
  const delays = clickStarts
    .map((start, k) => findClick(recording, start, template, Math.min(maxLag, (clickStarts[k + 1] ?? Infinity) - start - template.length)))
    .filter((match): match is Match => !!match && match.strength >= MIN_STRENGTH)
    .map((match) => (match.lag / sampleRate) * 1000)
    .sort((a, b) => a - b);
  if (delays.length < clickStarts.length / 2) {
    return null;
  }
  return delays[delays.length >> 1]!;
}
