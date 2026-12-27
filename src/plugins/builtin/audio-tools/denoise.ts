import { AppError, createFft } from '@/plugin-api';

/** Samples, one array a channel. */
type Sound = readonly Float32Array[];

/** Window (seconds): long enough to tell hum from a low note, short enough to keep attacks sharp. */
const WINDOW_S = 0.043;
/** Each sample lies in this many windows. */
const OVERLAP = 4;
/** Windows (one after the other) whose average is one look at the noise, and how many looks at most over the sound. */
const LOOK = 6;
const LOOKS = 1500;
/** The noise is what is there in the quietest tenth of the looks at a pitch – a little less than its average: made up for. */
const QUIET = 0.1;
const MAKE_UP = 1.6;
/** A pitch that always carries more than this share of the whole sound is music, not noise: a drone, a held organ note. */
const MOST = 0.05;
/** Less than this in a window (power a bin) is digital silence, which says nothing about the noise. */
const NOTHING = 1e-12;
/** How much a window's guess leans on the one before: high keeps what is left of the noise from twinkling. */
const LEAN = 0.96;
/** Works this long at a time (ms), then lets the page breathe. */
const SLICE_MS = 100;

const sizeOf = (rate: number) => 2 ** Math.round(Math.log2(rate * WINDOW_S));
const breathe = () => new Promise((resolve) => setTimeout(resolve));

/** Windows of one or two channels: two real signals go through one transform, as its real and imaginary part. */
function createSpectrum(size: number) {
  const transform = createFft(size);
  const window = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const power = new Float64Array(size / 2 + 1);
  return {
    re,
    im,
    window,
    transform,
    /** The power at each pitch of both channels together, in the window that begins at `at`. */
    look([left, right]: Sound, at: number): Float64Array {
      for (let i = 0; i < size; i++) {
        re[i] = (left![at + i] ?? 0) * window[i]!;
        im[i] = (right?.[at + i] ?? 0) * window[i]!;
      }
      transform(re, im);
      for (let k = 0; k <= size / 2; k++) {
        const m = (size - k) % size;
        power[k] = (re[k]! ** 2 + im[k]! ** 2 + re[m]! ** 2 + im[m]! ** 2) / 2;
      }
      return power;
    },
  };
}

/** The power of the noise at each pitch: of a stretch that is only noise (`pure`), or of the quiet moments of any sound. */
async function noiseOf(sound: Sound, rate: number, pure: boolean): Promise<Float64Array> {
  const size = sizeOf(rate);
  const length = sound[0]?.length ?? 0;
  const { look } = createSpectrum(size);
  const hop = size / 2;
  const span = hop * (LOOK + 1);
  if (length < span) {
    throw new AppError('audio-tools.tooShort', 'Too short to tell the noise');
  }
  const count = Math.min(LOOKS, Math.floor(length / span));
  const bins = size / 2 + 1;
  const looks: Float32Array[] = [];
  let since = performance.now();
  for (let n = 0; n < count; n++) {
    const from = Math.floor((n * (length - span)) / Math.max(1, count - 1));
    const mean = new Float32Array(bins);
    let silent = false;
    for (let w = 0; w < LOOK; w++) {
      const power = look(sound, from + w * hop);
      silent ||= power.every((v) => v < NOTHING);
      power.forEach((v, k) => (mean[k]! += v / LOOK));
    }
    if (!silent) {
      looks.push(mean);
    }
    if (performance.now() - since > SLICE_MS) {
      await breathe();
      since = performance.now();
    }
  }
  const noise = new Float64Array(bins);
  if (looks.length) {
    const column = new Float32Array(looks.length);
    const all = looks.reduce((sum, mean) => sum + mean.reduce((a, b) => a + b, 0), 0) / looks.length;
    for (let k = 0; k < bins; k++) {
      looks.forEach((mean, n) => (column[n] = mean[k]!));
      if (pure) {
        noise[k] = column.reduce((sum, v) => sum + v, 0) / column.length;
      } else {
        const quiet = column.sort()[Math.floor(QUIET * (column.length - 1))]!;
        noise[k] = quiet > MOST * all ? 0 : quiet * MAKE_UP;
      }
    }
  }
  return noise;
}

/**
 * Takes steady noise out – hiss, hum, a fan: at each pitch, where a moment is no louder than the noise, it gets quieter
 * by up to `db`; what stands out of the noise stays (a Wiener filter whose guess leans on the moment before). The noise
 * is learned from `sample`: only noise, or any sound, whose quiet moments then tell.
 */
export async function denoise(
  channels: Sound,
  rate: number,
  db: number,
  sample: { sound: Sound; pure: boolean },
): Promise<Float32Array<ArrayBuffer>[]> {
  const size = sizeOf(rate);
  const hop = size / OVERLAP;
  const least = 10 ** (-db / 20);
  const out = channels.map((c) => new Float32Array(c.length));
  const bins = size / 2 + 1;
  let since = performance.now();
  for (let c = 0; c < channels.length; c += 2) {
    const pair = channels.slice(c, c + 2);
    const noise = await noiseOf(sample.sound.slice(c, c + 2), rate, sample.pure);
    const { re, im, window, transform, look } = createSpectrum(size);
    const [left, right] = [out[c]!, out[c + 1]];
    // squared twice (in and out) the windows add up to this
    const scale = 1 / (size * OVERLAP * 0.375);
    /** What was left of each pitch in the window before, over the noise. */
    const before = new Float64Array(bins);
    for (let at = hop - size; at < left.length; at += hop) {
      const power = look(pair, at);
      for (let k = 0; k < bins; k++) {
        const over = noise[k]! > 0 ? power[k]! / noise[k]! : Infinity;
        let gain = 1;
        if (over < Infinity) {
          const guess = LEAN * before[k]! + (1 - LEAN) * Math.max(0, over - 1);
          const wiener = guess / (1 + guess);
          before[k] = wiener * wiener * over;
          gain = Math.max(least, wiener);
        }
        re[k]! *= gain;
        im[k]! *= gain;
        if (k > 0 && k < size / 2) {
          re[size - k]! *= gain;
          im[size - k]! *= gain;
        }
      }
      transform(re, im, true);
      for (let i = Math.max(0, -at); i < size && at + i < left.length; i++) {
        const w = window[i]! * scale;
        left[at + i]! += re[i]! * w;
        if (right) {
          right[at + i]! += im[i]! * w;
        }
      }
      if (performance.now() - since > SLICE_MS) {
        await breathe();
        since = performance.now();
      }
    }
  }
  return out;
}
