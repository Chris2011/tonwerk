import { describe, expect, it } from 'vitest';
import { levelGain, PEAK_LIMIT, TARGET_RMS } from '@/plugins/tuner/loudness';

const RATE = 1000;
const tone = (amplitude: number) => Float32Array.from({ length: RATE }, (_, i) => amplitude * Math.sin((2 * Math.PI * 10 * i) / RATE));

describe('levelGain', () => {
  it('brings a quiet recording up to the target loudness', () => {
    const quiet = tone(0.12); // like the SoundFont recordings: about −18 dBFS peak
    const gain = levelGain(quiet, RATE);
    expect(gain).toBeCloseTo(TARGET_RMS / (0.12 / Math.SQRT2), 3);
    expect(0.12 * gain).toBeLessThanOrEqual(PEAK_LIMIT + 1e-9);
  });

  it('never pushes a peak above the limit, and leaves silence alone', () => {
    const spiky = new Float32Array(RATE);
    spiky[10] = 0.5; // one click: low average, high peak
    expect(0.5 * levelGain(spiky, RATE)).toBeCloseTo(PEAK_LIMIT, 6);
    expect(levelGain(new Float32Array(RATE), RATE)).toBe(1);
  });
});
