/**
 * In-place iterative radix-2 FFT on separate real/imaginary arrays. Twiddles and the bit-reversal table
 * are computed once per size, so a transform allocates nothing (it runs in the audio worklet).
 */
export function createFft(size: number) {
  if (size < 2 || (size & (size - 1)) !== 0) {
    throw new RangeError(`FFT size ${size} is not a power of two`);
  }
  const levels = Math.log2(size);
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / size);
    sin[i] = Math.sin((2 * Math.PI * i) / size);
  }
  const reversed = new Uint32Array(size);
  for (let i = 0; i < size; i++) {
    let r = 0;
    for (let b = 0; b < levels; b++) {
      r = (r << 1) | ((i >>> b) & 1);
    }
    reversed[i] = r;
  }

  /** Forward transform; `inverse` = true gives the inverse without the 1/N scaling. */
  return function transform(re: Float64Array, im: Float64Array, inverse = false): void {
    for (let i = 0; i < size; i++) {
      const j = reversed[i]!;
      if (j > i) {
        [re[i], re[j]] = [re[j]!, re[i]!];
        [im[i], im[j]] = [im[j]!, im[i]!];
      }
    }
    const sign = inverse ? 1 : -1;
    for (let half = 1; half < size; half *= 2) {
      const step = size / (2 * half);
      for (let start = 0; start < size; start += 2 * half) {
        for (let k = 0; k < half; k++) {
          const wr = cos[k * step]!;
          const wi = sign * sin[k * step]!;
          const a = start + k;
          const b = a + half;
          const tr = wr * re[b]! - wi * im[b]!;
          const ti = wr * im[b]! + wi * re[b]!;
          re[b] = re[a]! - tr;
          im[b] = im[a]! - ti;
          re[a] = re[a]! + tr;
          im[a] = im[a]! + ti;
        }
      }
    }
  };
}
