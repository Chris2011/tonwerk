import { createFft } from './fft';

/**
 * Onset detection by spectral flux: how much the spectrum grows from one frame to the next. A new note adds
 * energy across its partials – also on top of a string still ringing, where the level hardly changes. Pure and
 * streaming; it runs in the audio worklet, so it allocates once.
 */

export interface OnsetOptions {
  /** FFT size: 1024 samples is about 21 ms at 48 kHz. */
  frameSize?: number;
  /** Samples from one frame to the next: 256 is about 5 ms – the resolution of an onset's time. */
  hop?: number;
  /** A peak must be this many times the average flux just before it. */
  sensitivity?: number;
  /** … and at least this flux (mean log growth per bin), so tiny peaks in silence do not count. */
  minFlux?: number;
  /** Frames quieter than this (RMS) have no onset: noise and hum between notes. */
  minRms?: number;
  /** Onsets closer than this (ms) are one: a strummed chord is one onset. */
  minGapMs?: number;
}

export interface Onset {
  /** Sample index of the onset, counted from the first sample pushed. */
  sample: number;
  /** Its spectral flux: how hard the attack was, roughly. */
  strength: number;
  /**
   * The spectral centroid of the attack (Hz): where its energy sits – low for a kick drum, in the middle for a snare,
   * high for cymbals.
   */
  centroid: number;
}

/** Partials above this say little about a new note. */
const MAX_HZ = 5000;
/** Frames of flux the threshold averages: about 80 ms at the default hop. */
const HISTORY = 16;
/**
 * Where in its frame a detected onset lies: the flux peaks once the attack has filled about this share of the
 * window (Hann); measured with generated plucks (test/unit/onset.test.ts).
 */
const ATTACK_SHARE = 0.35;

// shortcut: thresholds tuned on generated fixtures only (noise passes below sensitivity 1.2, a soft note is lost above
// 1.8); retune with own recordings in test/fixtures/recordings once play-guitar uses this
export function createOnsetDetector(sampleRate: number, options: OnsetOptions = {}) {
  const { frameSize = 1024, hop = 256, sensitivity = 1.5, minFlux = 0.05, minRms = 0.003, minGapMs = 50 } = options;
  const fft = createFft(frameSize);
  const re = new Float64Array(frameSize);
  const im = new Float64Array(frameSize);
  const window = Float64Array.from({ length: frameSize }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / frameSize));
  /** Bins up to MAX_HZ: the partials of a note; above them mostly hiss. */
  const bins = Math.min(frameSize / 2, Math.round((MAX_HZ * frameSize) / sampleRate));
  /**
   * The log spectra of the last frames, as a ring. Each frame is compared with the one a whole frame back: with
   * overlapping frames an attack would otherwise spread its growth over several small steps.
   */
  const lag = Math.max(1, Math.round(frameSize / hop));
  const spectra = Array.from({ length: lag }, () => new Float64Array(bins));
  /** The last `frameSize` samples, as a ring: the oldest at `pos`. */
  const ring = new Float32Array(frameSize);
  let pos = 0;
  const history = new Float64Array(HISTORY);
  const minGap = (minGapMs / 1000) * sampleRate;
  let filled = 0;
  let sinceHop = 0;
  let seen = 0;
  let frames = 0;
  /** The last frame's flux and where it was: a peak is known one frame later. */
  let last = { flux: 0, before: 0, threshold: Infinity, sample: 0, loud: false, centroid: 0 };
  let lastOnset = -Infinity;

  /** The flux of the frame ending now and its spectral centroid; keeps its log spectrum for the next one. */
  function flux(): { value: number; rms: number; centroid: number } {
    let sum = 0;
    for (let i = 0; i < frameSize; i++) {
      const sample = ring[(pos + i) % frameSize]!;
      sum += sample * sample;
      re[i] = sample * window[i]!;
      im[i] = 0;
    }
    fft(re, im);
    // the oldest spectrum in the ring is the one a frame back; this frame's takes its place
    const spectrum = spectra[frames % lag]!;
    let growth = 0;
    for (let bin = 1; bin < bins; bin++) {
      // log compression: a quiet partial that starts counts, not only the loudest one
      const level = Math.log1p(Math.sqrt(re[bin]! * re[bin]! + im[bin]! * im[bin]!));
      growth += Math.max(0, level - spectrum[bin]!);
      spectrum[bin] = level;
    }
    // the centroid over the whole spectrum: cymbals live far above the bins the flux looks at
    let weighted = 0;
    let total = 0;
    for (let bin = 1; bin < frameSize / 2; bin++) {
      const magnitude = Math.sqrt(re[bin]! * re[bin]! + im[bin]! * im[bin]!);
      weighted += magnitude * bin;
      total += magnitude;
    }
    const centroid = total > 0 ? ((weighted / total) * sampleRate) / frameSize : 0;
    return { value: growth / bins, rms: Math.sqrt(sum / frameSize), centroid };
  }

  /** Looks at the frame ending at sample `end`; returns the onset found one frame back, if any. */
  function step(end: number): Onset | undefined {
    const { value, rms, centroid } = flux();
    const average = history.reduce((a, b) => a + b, 0) / Math.min(HISTORY, Math.max(1, frames));
    let found: Onset | undefined;
    // the last frame is a peak: above the frame before and after, above the threshold, loud enough, not too soon
    if (last.loud && last.flux > last.before && last.flux >= value && last.flux > last.threshold && last.sample - lastOnset >= minGap) {
      found = { sample: last.sample, strength: last.flux, centroid: last.centroid };
      lastOnset = last.sample;
    }
    // the first frames have nothing a frame back: whatever sounds as the stream starts is no onset
    const threshold = frames < lag ? Infinity : minFlux + sensitivity * average;
    last = {
      flux: value,
      before: last.flux,
      threshold,
      sample: Math.round(end - frameSize * (1 - ATTACK_SHARE)),
      loud: rms >= minRms,
      centroid,
    };
    history[frames % HISTORY] = value;
    frames++;
    return found;
  }

  return {
    /** Feeds the next samples (any block size); returns the onsets found in them, oldest first. */
    push(samples: ArrayLike<number>): Onset[] {
      const onsets: Onset[] = [];
      for (let i = 0; i < samples.length; i++) {
        ring[pos] = samples[i]!;
        pos = (pos + 1) % frameSize;
        seen++;
        filled = Math.min(frameSize, filled + 1);
        if (filled === frameSize && ++sinceHop >= hop) {
          sinceHop = 0;
          const onset = step(seen);
          if (onset) {
            onsets.push(onset);
          }
        }
      }
      return onsets;
    },
  };
}
