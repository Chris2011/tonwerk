/** The knobs of the gate: when it opens (dB), how far it closes (dB), how fast (ms), how long it stays open (ms). */
export interface GateParams {
  threshold: number;
  floor: number;
  attack: number;
  release: number;
  hold: number;
}

/** What the gate remembers from one block to the next. */
export interface GateState {
  /** How loud it is, following the sound. */
  envelope: number;
  gain: number;
  /** Samples it stays open after the sound fell below the threshold. */
  holding: number;
  open: boolean;
}

export const newGateState = (): GateState => ({ envelope: 0, gain: 0, holding: 0, open: false });
/** It closes this much below where it opens (dB): no chatter on a sound right at the threshold. */
const HYSTERESIS_DB = 6;
const dbToGain = (db: number) => 10 ** (db / 20);

/**
 * A noise gate on a block: quiet parts – hum, bleed, breath – are turned down to the floor, the rest passes. Writes into
 * `outputs`, one array a channel; `inputs` may have fewer channels (mono), then the first is used for all. With a `key`
 * (sidechain) another track opens it – a kick opening a bass, say.
 */
export function gateBlock(
  inputs: readonly Float32Array[],
  outputs: Float32Array[],
  p: GateParams,
  state: GateState,
  sampleRate: number,
  key: readonly Float32Array[] = [],
): void {
  const drive = key.length ? key : inputs;
  const open = dbToGain(p.threshold);
  const close = dbToGain(p.threshold - HYSTERESIS_DB);
  const floor = dbToGain(p.floor);
  const fall = Math.exp(-1 / ((p.release / 1000) * sampleRate));
  const rise = Math.exp(-1 / ((Math.max(0.1, p.attack) / 1000) * sampleRate));
  const holdFor = Math.round((p.hold / 1000) * sampleRate);
  const frames = outputs[0]?.length ?? 0;
  for (let i = 0; i < frames; i++) {
    let level = 0;
    for (const channel of drive) {
      level = Math.max(level, Math.abs(channel[i] ?? 0));
    }
    state.envelope = Math.max(level, state.envelope * fall);
    if (state.envelope >= open) {
      state.open = true;
      state.holding = holdFor;
    } else if (state.envelope < close) {
      state.holding = Math.max(0, state.holding - 1);
      state.open = state.holding > 0 && state.open;
    }
    const target = state.open ? 1 : floor;
    // opens fast (attack), closes slowly (release)
    state.gain = target > state.gain ? target + (state.gain - target) * rise : target + (state.gain - target) * fall;
    outputs.forEach((out, c) => (out[i] = ((inputs[c] ?? inputs[0])?.[i] ?? 0) * state.gain));
  }
}
