/** Samples of a room's echo: noise that dies away to −60 dB in `seconds`, a little different left and right. */
export function impulseSamples(sampleRate: number, seconds: number, seed: number): Float32Array<ArrayBuffer> {
  const length = Math.max(1, Math.round(sampleRate * seconds));
  const out = new Float32Array(length);
  // −60 dB at the end: e^(−6.9) ≈ 0.001
  const decay = 6.9 / length;
  let state = seed;
  for (let i = 0; i < length; i++) {
    // a fixed sequence instead of Math.random: the same room sounds – and exports – the same every time
    state = (state * 16807) % 2147483647;
    out[i] = ((state / 2147483647) * 2 - 1) * Math.exp(-decay * i);
  }
  return out;
}

/** The echo of a room as a stereo buffer for a convolver. */
export function reverbImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const left = impulseSamples(ctx.sampleRate, seconds, 1);
  const right = impulseSamples(ctx.sampleRate, seconds, 7);
  const buffer = ctx.createBuffer(2, left.length, ctx.sampleRate);
  buffer.copyToChannel(left, 0);
  buffer.copyToChannel(right, 1);
  return buffer;
}
