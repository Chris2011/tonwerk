/** The knobs of the limiter: how much louder the sound comes in, and the level no peak goes over (dB). */
export interface LimiterParams {
  gain: number;
  ceiling: number;
}

/** How far it looks ahead (seconds): the gain is down before the peak comes. The sound is late by as much. */
const LOOK_S = 0.0015;
const RELEASE_S = 0.1;
/** How fast a turned `gain` is followed (seconds): no crackle. */
const FOLLOW_S = 0.02;
const dbToGain = (db: number) => 10 ** (db / 20);

/** Three points between two samples: a windowed sinc over 12 neighbours – peaks lie there too (BS.1770 Annex 2). */
const TAPS = [1, 2, 3].map((p) =>
  Float64Array.from({ length: 12 }, (_, k) => {
    const t = k - 5 - p / 4;
    return (Math.sin(Math.PI * t) / (Math.PI * t)) * 0.5 * (1 + Math.cos((Math.PI * t) / 6));
  }),
);
/** The neighbours after a sample that its peak needs. */
const AHEAD = 6;

/** What the limiter remembers from one block to the next: rings of the last samples and gains. */
export interface LimiterState {
  look: number;
  mask: number;
  /** Samples so far. */
  at: number;
  drive: number;
  sound: Float64Array[];
  release: number;
  /** The gain each sample allows, and the lowest of the last `look` of them. */
  allowed: Float64Array;
  lowest: Float64Array;
  lowestAt: number;
  sum: number;
}

export function newLimiterState(sampleRate: number, { gain }: LimiterParams): LimiterState {
  const look = Math.max(1, Math.round(LOOK_S * sampleRate));
  const size = 2 ** Math.ceil(Math.log2(look + AHEAD + 12));
  return {
    look,
    mask: size - 1,
    at: size,
    drive: dbToGain(gain),
    sound: [new Float64Array(size), new Float64Array(size)],
    release: 1,
    allowed: new Float64Array(size).fill(1),
    lowest: new Float64Array(size).fill(1),
    lowestAt: 0,
    sum: look,
  };
}

/** How many samples late the sound comes out. */
export const delayOf = ({ look }: LimiterState): number => AHEAD + look - 1;

/**
 * The limiter on a block: every peak, also between the samples, is kept under the ceiling. The gain a peak allows is
 * held over the look-ahead and averaged over as much, so it glides down and has arrived when the peak comes out.
 * Both channels turn alike. Writes into `outputs`; a mono input goes to both, none is silence (what is inside comes out).
 */
export function limiterBlock(
  inputs: readonly Float32Array[],
  outputs: Float32Array[],
  p: LimiterParams,
  s: LimiterState,
  sampleRate: number,
): void {
  const { look, mask, sound, allowed, lowest } = s;
  const ceiling = dbToGain(p.ceiling);
  const gain = dbToGain(p.gain);
  const follow = 1 - Math.exp(-1 / (FOLLOW_S * sampleRate));
  const up = 1 - Math.exp(-1 / (RELEASE_S * sampleRate));
  const frames = outputs[0]?.length ?? 0;
  for (let i = 0; i < frames; i++) {
    const n = s.at++;
    s.drive += (gain - s.drive) * follow;
    // the sample whose neighbours are all here now
    const k = n - AHEAD;
    let peak = 0;
    for (let c = 0; c < sound.length; c++) {
      const ring = sound[c]!;
      ring[n & mask] = ((inputs[c] ?? inputs[0])?.[i] ?? 0) * s.drive;
      const beside = Math.max(Math.abs(ring[k & mask]!), Math.abs(ring[(k + 1) & mask]!));
      peak = Math.max(peak, beside);
      // between two quiet samples no peak reaches the ceiling
      if (beside > ceiling / 4) {
        for (const taps of TAPS) {
          let v = 0;
          for (let j = 0; j < 12; j++) {
            v += taps[j]! * ring[(k - 5 + j) & mask]!;
          }
          peak = Math.max(peak, Math.abs(v));
        }
      }
    }
    s.release = Math.min(peak > ceiling ? ceiling / peak : 1, s.release + (1 - s.release) * up);
    allowed[k & mask] = s.release;
    if (s.release <= allowed[s.lowestAt & mask]!) {
      s.lowestAt = k;
    } else if (s.lowestAt <= k - look) {
      // the lowest is out of sight: look for the next
      s.lowestAt = k;
      for (let j = k - look + 1; j < k; j++) {
        if (allowed[j & mask]! < allowed[s.lowestAt & mask]!) {
          s.lowestAt = j;
        }
      }
    }
    s.sum -= lowest[(k - look) & mask]!;
    lowest[k & mask] = allowed[s.lowestAt & mask]!;
    s.sum += lowest[k & mask]!;
    const turn = Math.min(1, s.sum / look);
    outputs.forEach((out, c) => (out[i] = (sound[c] ?? sound[0]!)[(k - look + 1) & mask]! * turn));
  }
}
