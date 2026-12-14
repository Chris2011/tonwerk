/** Window of the stretch (seconds): long enough for a low voice, short enough to keep the beat sharp. */
const WINDOW_S = 0.04;
/** How far a window may move to fit the one before (seconds). */
const SEARCH_S = 0.012;
/** The search compares every this many samples only – a sixteenth of the work, and still the right place. */
const STRIDE = 4;

/**
 * Time stretch without changing the pitch (WSOLA): windows of the input, each one moved a little to where it fits
 * the end of the one before best, laid half over each other. `factor` > 1 makes it longer (slower).
 * shortcut: runs where it is called, about 20 ms a second of audio – a worker when songs long enough to stall it are stretched.
 */
export function stretch(input: Float32Array, factor: number, rate: number): Float32Array {
  const size = Math.max(64, Math.round(WINDOW_S * rate) & ~1);
  const hop = size / 2;
  const search = Math.round(SEARCH_S * rate);
  const length = Math.round(input.length * factor);
  const out = new Float32Array(length + size);
  const weight = new Float32Array(length + size);
  const window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  // where the last window was taken from: the next one fits on to what followed it there
  let prev = 0;
  for (let at = 0; at < length; at += hop) {
    const ideal = Math.round(at / factor);
    let from = Math.min(Math.max(0, ideal), Math.max(0, input.length - size));
    if (at > 0) {
      const target = prev + hop;
      let best = -Infinity;
      for (let shift = -search; shift <= search; shift += STRIDE) {
        const candidate = ideal + shift;
        if (candidate < 0 || candidate + size > input.length) {
          continue;
        }
        let score = 0;
        for (let i = 0; i < hop; i += STRIDE) {
          score += (input[candidate + i] ?? 0) * (input[target + i] ?? 0);
        }
        if (score > best) {
          best = score;
          from = candidate;
        }
      }
    }
    for (let i = 0; i < size; i++) {
      out[at + i]! += (input[from + i] ?? 0) * window[i]!;
      weight[at + i]! += window[i]!;
    }
    prev = from;
  }
  for (let i = 0; i < length; i++) {
    out[i] = weight[i]! > 1e-3 ? out[i]! / weight[i]! : out[i]!;
  }
  return out.slice(0, length);
}

/** Audio read faster or slower to `length` samples: higher or lower, by straight lines between samples. shortcut: linear, a little dull up high; a better filter when it is heard. */
export function resample(input: Float32Array, length: number): Float32Array {
  const out = new Float32Array(length);
  const step = input.length / length;
  for (let i = 0; i < length; i++) {
    const at = i * step;
    const k = Math.floor(at);
    const a = input[k] ?? 0;
    const b = input[k + 1] ?? a;
    out[i] = a + (b - a) * (at - k);
  }
  return out;
}

/** Higher or lower by `semitones`, the same length: stretched by the ratio, then read faster by it. */
export function pitchShift(input: Float32Array, semitones: number, rate: number): Float32Array {
  const ratio = 2 ** (semitones / 12);
  return resample(stretch(input, ratio, rate), input.length);
}
