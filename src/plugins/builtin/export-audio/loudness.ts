/** How loud a piece of audio is (EBU R128 / ITU-R BS.1770-4). */
export interface Loudness {
  /** Integrated loudness over the whole (LUFS); -Infinity for silence. */
  integrated: number;
  /** Loudness range: how far quiet and loud parts lie apart (LU). */
  range: number;
  /** The highest level between the samples too, 4× oversampled (dBTP). */
  truePeak: number;
}

/** Two biquads, high shelf then high pass: the ear's weighting (K), for any sample rate (coefficients after libebur128). */
function kWeighted(input: Float32Array, rate: number): Float64Array {
  const shelf = (() => {
    const K = Math.tan((Math.PI * 1681.974450955533) / rate);
    const Q = 0.7071752369554196;
    const Vh = 10 ** (3.999843853973347 / 20);
    const Vb = Vh ** 0.4996667741545416;
    const a0 = 1 + K / Q + K * K;
    return {
      b: [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0],
      a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0],
    };
  })();
  const pass = (() => {
    const K = Math.tan((Math.PI * 38.13547087602444) / rate);
    const Q = 0.5003270373238773;
    const a0 = 1 + K / Q + K * K;
    return { b: [1, -2, 1], a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0] };
  })();
  const out = Float64Array.from(input);
  for (const { b, a } of [shelf, pass]) {
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < out.length; i++) {
      const x = out[i]!;
      const y = b[0]! * x + b[1]! * x1 + b[2]! * x2 - a[0]! * y1 - a[1]! * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      out[i] = y;
    }
  }
  return out;
}

const HOP_S = 0.1;
const lufs = (power: number) => -0.691 + 10 * Math.log10(power);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** 4× oversampling between two samples: three points each, windowed sinc over 12 neighbours (as BS.1770 Annex 2). */
const TAPS = [1, 2, 3].map((p) =>
  Array.from({ length: 12 }, (_, k) => {
    const t = k - 5 - p / 4;
    return (Math.sin(Math.PI * t) / (Math.PI * t)) * 0.5 * (1 + Math.cos((Math.PI * t) / 6));
  }),
);

function truePeakOf(channel: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < channel.length; i++) {
    peak = Math.max(peak, Math.abs(channel[i]!));
  }
  for (let i = 5; i < channel.length - 6; i++) {
    // between two quiet samples no peak can come near the highest
    if (Math.abs(channel[i]!) < peak / 4 && Math.abs(channel[i + 1]!) < peak / 4) {
      continue;
    }
    for (const taps of TAPS) {
      let v = 0;
      for (let k = 0; k < 12; k++) {
        v += taps[k]! * channel[i - 5 + k]!;
      }
      peak = Math.max(peak, Math.abs(v));
    }
  }
  return peak;
}

/** The loudness of these channels (left and right weigh the same; BS.1770's surround weights are not needed here). */
export function measureLoudness(channels: readonly Float32Array[], rate: number): Loudness {
  const hop = Math.round(rate * HOP_S);
  const hops = Math.floor((channels[0]?.length ?? 0) / hop);
  // the energy of each 100 ms, summed over the channels: 400 ms blocks are 4 of them, 3 s windows 30
  const energy = new Float64Array(hops);
  for (const channel of channels) {
    const weighted = kWeighted(channel, rate);
    for (let h = 0; h < hops; h++) {
      let sum = 0;
      for (let i = h * hop; i < (h + 1) * hop; i++) {
        sum += weighted[i]! ** 2;
      }
      energy[h]! += sum;
    }
  }
  const blocks = (size: number) =>
    Array.from({ length: Math.max(0, hops - size + 1) }, (_, h) => energy.subarray(h, h + size).reduce((s, e) => s + e, 0) / (size * hop));
  const heard = (powers: number[]) => powers.filter((p) => lufs(p) > -70);

  const momentary = heard(blocks(4));
  const relative = momentary.length ? lufs(mean(momentary)) - 10 : 0;
  const gated = momentary.filter((p) => lufs(p) > relative);
  const integrated = gated.length ? lufs(mean(gated)) : -Infinity;

  const shortTerm = heard(blocks(30));
  const floor = shortTerm.length ? lufs(mean(shortTerm)) - 20 : 0;
  const levels = shortTerm
    .map(lufs)
    .filter((l) => l > floor)
    .sort((a, b) => a - b);
  const at = (q: number) => levels[Math.min(levels.length - 1, Math.round(q * (levels.length - 1)))]!;
  const range = levels.length ? at(0.95) - at(0.1) : 0;

  const truePeak = 20 * Math.log10(Math.max(...channels.map(truePeakOf), 1e-10));
  return { integrated, range, truePeak };
}
