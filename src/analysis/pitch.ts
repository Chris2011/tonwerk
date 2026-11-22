import { createFft } from './fft';

/**
 * Pitch detection with YIN (de Cheveigné & Kawahara 2002): difference function, cumulative mean
 * normalised difference (CMNDF), the first dip below a threshold, parabolic interpolation.
 * Runs in the audio worklet, so the detector allocates its scratch memory once and never again, and
 * computes the difference function with an FFT: a render quantum leaves only ~2.7 ms.
 */

export interface PitchOptions {
  /** Lowest frequency to find (Hz); sets the longest period searched. */
  minFrequency?: number;
  /** Highest frequency to find (Hz). */
  maxFrequency?: number;
  /** CMNDF threshold: lower = stricter, fewer false notes; 0.1–0.2 is typical. */
  threshold?: number;
}

export interface Pitch {
  frequency: number;
  /** 0 … 1; 1 is a perfectly periodic signal. */
  clarity: number;
}

/**
 * Returns a detector for blocks of `windowSize` samples. The period search covers up to
 * `sampleRate / minFrequency` samples; the rest of the window is the integration length.
 */
/** How much deeper the dip at twice the period must be to count as the true period (see the octave check). */
const OCTAVE_GAIN = 0.02;

export function createPitchDetector(windowSize: number, sampleRate: number, options: PitchOptions = {}) {
  const { minFrequency = 30, maxFrequency = 2000, threshold = 0.15 } = options;
  const tauMin = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const tauMax = Math.min(Math.ceil(sampleRate / minFrequency), Math.floor(windowSize / 2));
  const integration = windowSize - tauMax;
  const cmndf = new Float64Array(tauMax + 1);
  // d(τ) = Σ x[i]² + Σ x[i+τ]² − 2·Σ x[i]·x[i+τ] over i < integration. The cross term is a correlation
  // (FFT, no wrap-around because i + τ < windowSize ≤ fftSize), the energies come from prefix sums.
  let fftSize = 2;
  while (fftSize < windowSize) {
    fftSize *= 2;
  }
  const fft = createFft(fftSize);
  const aRe = new Float64Array(fftSize);
  const aIm = new Float64Array(fftSize);
  const xRe = new Float64Array(fftSize);
  const xIm = new Float64Array(fftSize);
  const energy = new Float64Array(windowSize + 1);

  /** Parabola through the three points around a dip: its sub-sample position and its depth. */
  const valley = (t: number) => {
    const a = cmndf[t - 1]!;
    const b = cmndf[t]!;
    const c = t < tauMax ? cmndf[t + 1]! : b;
    const curvature = a + c - 2 * b;
    if (curvature <= 0) {
      return { shift: 0, depth: b };
    }
    const shift = (a - c) / (2 * curvature);
    return { shift, depth: Math.max(0, b - (curvature * shift * shift) / 2) };
  };

  return function detect(samples: ArrayLike<number>): Pitch | null {
    if (samples.length < windowSize) {
      return null;
    }
    // Cross term via FFT: conj(A) · X, transformed back.
    for (let i = 0; i < fftSize; i++) {
      const x = i < windowSize ? samples[i]! : 0;
      xRe[i] = x;
      xIm[i] = 0;
      aRe[i] = i < integration ? x : 0;
      aIm[i] = 0;
    }
    for (let i = 0; i < windowSize; i++) {
      energy[i + 1] = energy[i]! + samples[i]! * samples[i]!;
    }
    fft(aRe, aIm);
    fft(xRe, xIm);
    for (let i = 0; i < fftSize; i++) {
      const re = aRe[i]! * xRe[i]! + aIm[i]! * xIm[i]!;
      const im = aRe[i]! * xIm[i]! - aIm[i]! * xRe[i]!;
      xRe[i] = re;
      xIm[i] = im;
    }
    fft(xRe, xIm, true);

    // Difference function d(τ) and its normalisation d'(τ) = d(τ) · τ / Σ d(1…τ).
    const head = energy[integration]!;
    cmndf[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      const cross = xRe[tau]! / fftSize;
      const sum = Math.max(0, head + energy[tau + integration]! - energy[tau]! - 2 * cross);
      running += sum;
      cmndf[tau] = running > 0 ? (sum * tau) / running : 1;
    }

    // The first dip below the threshold, followed down to its minimum; else the deepest dip.
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (cmndf[t]! < threshold) {
        while (t + 1 <= tauMax && cmndf[t + 1]! < cmndf[t]!) {
          t++;
        }
        tau = t;
        break;
      }
    }
    if (tau < 0) {
      let best = tauMin;
      for (let t = tauMin + 1; t <= tauMax; t++) {
        if (cmndf[t]! < cmndf[best]!) {
          best = t;
        }
      }
      if (cmndf[best]! > 0.5) {
        return null; // no periodicity worth naming
      }
      tau = best;
    }

    // Octave check: with a weak fundamental and weak odd partials (a guitar's low strings through a small
    // microphone) half the period already dips below the threshold. The true period then dips clearly deeper.
    // Dips are compared at their interpolated bottom: at short periods the bottom falls between samples.
    // For a clean tone both dips are near zero, so nothing changes.
    let dip = valley(tau);
    for (let doubled = 2 * tau; doubled + 2 <= tauMax; doubled = 2 * tau) {
      let t = doubled;
      for (let s = doubled - 2; s <= doubled + 2; s++) {
        if (cmndf[s]! < cmndf[t]!) {
          t = s;
        }
      }
      const next = valley(t);
      if (dip.depth - next.depth > OCTAVE_GAIN && next.depth < dip.depth / 2) {
        tau = t;
        dip = next;
      } else {
        break;
      }
    }

    return { frequency: sampleRate / (tau + dip.shift), clarity: Math.max(0, Math.min(1, 1 - dip.depth)) };
  };
}
