/**
 * A plucked string, computed (Karplus–Strong with the usual extensions): a delay line one period long is
 * filled with a short noise burst – the pluck – and fed back through a gentle low-pass, so high partials die
 * first, as on a real string. An allpass tunes the fractional part of the period, so the pitch is exact.
 * Pure function: returns the samples, the caller plays them.
 */
export interface StringVoice {
  /** Seconds until the string has faded by 60 dB. */
  decay: number;
  /** 0 = dark (thumb, nylon) … 1 = bright (pick, steel). */
  brightness: number;
  /** Where the string is plucked, as a fraction of its length (0.1 near the bridge = twangy). */
  pickPosition: number;
  /** Resonances of the body, applied when playing: centre frequency, quality, gain in dB. */
  body: readonly { frequency: number; q: number; gain: number }[];
  /** Pairs of strings (mandolin courses): the two are this many cents apart, which gives the shimmer. */
  chorusCents?: number;
}

/** Repeatable noise, so a string sounds the same every time it is tapped. */
function noise(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 31 - 1;
  };
}

export function renderPluck(
  frequency: number,
  sampleRate: number,
  voice: StringVoice,
  seconds = voice.decay,
  seed = 1,
): Float32Array<ArrayBuffer> {
  const period = sampleRate / frequency;
  // Loop delay = buffer length + 0.5 (two-point average) + allpass delay d, with d kept in [0.5, 1.5).
  const length = Math.max(2, Math.floor(period - 1));
  const d = period - 0.5 - length;
  const a = (1 - d) / (1 + d);
  // Loop gain per period for a 60 dB fade over `decay` seconds.
  const gain = 10 ** (-3 / (voice.decay * frequency));

  // The pluck: noise, smoothed by brightness, with a notch for the pick position (a comb on the burst).
  const random = noise(seed);
  const smooth = 0.95 - 0.9 * voice.brightness;
  const pickOffset = Math.max(1, Math.round(voice.pickPosition * length));
  const burst = new Float32Array(length);
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = smooth * last + (1 - smooth) * random();
    burst[i] = last;
  }
  const line = Float32Array.from(burst, (v, i) => v - (i >= pickOffset ? burst[i - pickOffset]! : 0));
  const peak = line.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1;
  line.forEach((v, i) => (line[i] = (0.8 * v) / peak));

  const out = new Float32Array(Math.round(seconds * sampleRate));
  let index = 0;
  let previous = 0;
  let apIn = 0;
  let apOut = 0;
  for (let n = 0; n < out.length; n++) {
    const x = line[index]!;
    out[n] = x;
    const averaged = gain * 0.5 * (x + previous);
    previous = x;
    const tuned = a * averaged + apIn - a * apOut;
    apIn = averaged;
    apOut = tuned;
    line[index] = tuned;
    index = (index + 1) % length;
  }
  return out;
}
