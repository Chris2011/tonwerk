import { createFft } from '@/plugin-api';

/** What the model Spleeter takes a song apart into; `other` is all that is none of the rest: guitars, keys, strings … */
export const STEMS = ['vocals', 'drums', 'bass', 'other'] as const;
export type Stem = (typeof STEMS)[number];

/** The sound the model was made for. */
export const RATE = 44_100;
const SIZE = 4096;
const HOP = 1024;
/** What the model sees at once: about twelve seconds, up to 11 kHz. */
export const FRAMES = 512;
export const BINS = 1024;
const HALF = SIZE / 2 + 1;
const PIECE = FRAMES * HOP;
/** Silence before the sound, so that its first sample lies under as many windows as every other. */
const LEAD = SIZE - HOP;
/** Four squared Hann windows, each a quarter further on, add up to this everywhere. */
const OVERLAP = 1.5;
const TINY = 1e-10;

/** How loud the model takes each stem to be: two channels of `FRAMES` × `BINS`, as it was given the mix. */
export type Estimate = (mix: Float32Array<ArrayBuffer>) => Promise<Record<Stem, Float32Array>>;

export const piecesIn = (samples: number) => Math.ceil((LEAD + samples) / PIECE);

/**
 * Takes a stereo sound apart, one output for each of `groups` (stems that stay together), piece by piece. Each
 * output is the mix, turned down at every moment and pitch by the share of its stems; the shares add up to one, so the
 * outputs of all stems add up to the mix.
 */
export async function* split(mix: readonly [Float32Array, Float32Array], groups: readonly (readonly Stem[])[], estimate: Estimate) {
  const length = mix[0].length;
  const fft = createFft(SIZE);
  const window = Float64Array.from({ length: SIZE }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SIZE));
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);
  // left and right of the piece: real and imaginary part
  const [lre, lim, rre, rim] = Array.from({ length: 4 }, () => new Float32Array(FRAMES * HALF)) as [
    Float32Array,
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  const sums = groups.map(() => [new Float32Array(PIECE + SIZE), new Float32Array(PIECE + SIZE)] as const);

  for (let piece = 0; piece < piecesIn(length); piece++) {
    const start = piece * PIECE - LEAD;
    const loud = new Float32Array(2 * FRAMES * BINS);
    for (let f = 0; f < FRAMES; f++) {
      // both channels in one transform: the left as its real part, the right as its imaginary part
      for (let i = 0; i < SIZE; i++) {
        const at = start + f * HOP + i;
        re[i] = (mix[0][at] ?? 0) * window[i]!;
        im[i] = (mix[1][at] ?? 0) * window[i]!;
      }
      fft(re, im);
      for (let k = 0; k < HALF; k++) {
        const m = (SIZE - k) % SIZE;
        const at = f * HALF + k;
        lre[at] = (re[k]! + re[m]!) / 2;
        lim[at] = (im[k]! - im[m]!) / 2;
        rre[at] = (im[k]! + im[m]!) / 2;
        rim[at] = (re[m]! - re[k]!) / 2;
        if (k < BINS) {
          loud[f * BINS + k] = Math.hypot(lre[at], lim[at]);
          loud[(FRAMES + f) * BINS + k] = Math.hypot(rre[at], rim[at]);
        }
      }
    }
    const heard = await estimate(loud);

    for (const [g, group] of groups.entries()) {
      const [left, right] = sums[g]!;
      const share = (at: number) => {
        let mine = 0;
        let all = TINY;
        for (const stem of STEMS) {
          const power = heard[stem][at]! ** 2;
          all += power;
          mine += group.includes(stem) ? power + TINY / STEMS.length : 0;
        }
        return mine / all;
      };
      for (let f = 0; f < FRAMES; f++) {
        let l = 0;
        let r = 0;
        let lSum = 0;
        let rSum = 0;
        for (let k = 0; k < HALF; k++) {
          if (k < BINS) {
            l = share(f * BINS + k);
            r = share((FRAMES + f) * BINS + k);
            lSum += l;
            rSum += r;
          } else if (k === BINS) {
            // higher than the model hears: the share of the moment as a whole
            l = lSum / BINS;
            r = rSum / BINS;
          }
          const at = f * HALF + k;
          const m = (SIZE - k) % SIZE;
          const [a, b, c, d] = [l * lre[at]!, l * lim[at]!, r * rre[at]!, r * rim[at]!];
          re[m] = a + d;
          im[m] = c - b;
          re[k] = a - d;
          im[k] = b + c;
        }
        fft(re, im, true);
        for (let i = 0; i < SIZE; i++) {
          const gain = window[i]! / (SIZE * OVERLAP);
          left[f * HOP + i]! += re[i]! * gain;
          right[f * HOP + i]! += im[i]! * gain;
        }
      }
    }
    // done up to where the next piece begins
    const from = Math.max(0, -start);
    const to = Math.min(PIECE, length - start);
    yield sums.map(
      (channels) => channels.map((sum) => sum.slice(from, Math.max(from, to))) as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>],
    );
    for (const sum of sums.flat()) {
      sum.copyWithin(0, PIECE);
      sum.fill(0, SIZE);
    }
  }
}
