/** The knobs of the ducking: how loud the driving track must be (dB), how far it turns this one down (dB), how fast (ms). */
export interface DuckParams {
  threshold: number;
  amount: number;
  attack: number;
  release: number;
}

/** What the ducking remembers from one block to the next. */
export interface DuckState {
  /** How loud the driving track is, following it. */
  envelope: number;
  gain: number;
}

export const newDuckState = (): DuckState => ({ envelope: 0, gain: 1 });
/** How long the loudness of the driving track is held (seconds): no flutter between the waves of a low note. */
const HOLD_S = 0.05;
const dbToGain = (db: number) => 10 ** (db / 20);

/**
 * Ducking on a block: while the key – the track that drives it (sidechain) – is louder than the threshold, the sound is
 * turned down by `amount`, and up again when it is quiet. Without a key the sound drives itself. Writes into `outputs`,
 * one array a channel; `inputs` may have fewer channels (mono), then the first is used for all.
 */
export function duckBlock(
  inputs: readonly Float32Array[],
  key: readonly Float32Array[],
  outputs: Float32Array[],
  p: DuckParams,
  state: DuckState,
  sampleRate: number,
): void {
  const threshold = dbToGain(p.threshold);
  const low = dbToGain(p.amount);
  const fall = Math.exp(-1 / (HOLD_S * sampleRate));
  const down = Math.exp(-1 / ((Math.max(0.1, p.attack) / 1000) * sampleRate));
  const up = Math.exp(-1 / ((Math.max(1, p.release) / 1000) * sampleRate));
  const drive = key.length ? key : inputs;
  const frames = outputs[0]?.length ?? 0;
  for (let i = 0; i < frames; i++) {
    let level = 0;
    for (const channel of drive) {
      level = Math.max(level, Math.abs(channel[i] ?? 0));
    }
    state.envelope = Math.max(level, state.envelope * fall);
    const target = state.envelope >= threshold ? low : 1;
    state.gain = target + (state.gain - target) * (target < state.gain ? down : up);
    outputs.forEach((out, c) => (out[i] = ((inputs[c] ?? inputs[0])?.[i] ?? 0) * state.gain));
  }
}
