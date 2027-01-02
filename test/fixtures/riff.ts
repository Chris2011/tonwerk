import { pluckedString, SAMPLE_RATE } from './signals';
import { writeWav } from './wav';

/** A riff on a guitar's low strings, generated: a note every half second (120 BPM in quarters). */
export const RIFF = [40, 43, 45, 47, 45, 43, 40, 40];

export function riffWav(): Buffer {
  const step = SAMPLE_RATE / 2;
  const samples = new Float32Array((RIFF.length + 1) * step);
  RIFF.forEach((pitch, i) => samples.set(pluckedString(440 * 2 ** ((pitch - 69) / 12), step, { noise: 0.002, seed: i + 1 }), i * step));
  return Buffer.from(writeWav(samples, SAMPLE_RATE));
}
