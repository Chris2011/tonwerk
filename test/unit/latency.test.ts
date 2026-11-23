import { describe, expect, it } from 'vitest';
import { clickTemplate, measureLatency } from '@/input/latency';
import { whiteNoise } from '../fixtures/signals';

const RATE = 48000;
const CLICKS = Array.from({ length: 8 }, (_, k) => Math.round((0.2 + 0.4 * k) * RATE));

/** A recording of the clicks after `delayMs`, quieter and with room noise, like a laptop microphone hears them. */
function recording(delayMs: number, { level = 0.2, noise = 0.02, missing = [] as number[] } = {}): Float32Array {
  const out = whiteNoise(4 * RATE, noise, 3);
  const click = clickTemplate(RATE);
  const delay = Math.round((delayMs / 1000) * RATE);
  CLICKS.forEach((start, k) => {
    if (!missing.includes(k)) {
      click.forEach((v, i) => (out[start + delay + i]! += level * v));
    }
  });
  return out;
}

describe('latency measurement', () => {
  it('finds the round trip within a millisecond', () => {
    for (const ms of [12, 87.5, 123, 310]) {
      expect(measureLatency(recording(ms), RATE, CLICKS)).toBeCloseTo(ms, 0);
    }
  });

  it('copes with a few clicks drowned by noise', () => {
    expect(measureLatency(recording(140, { missing: [1, 4, 6] }), RATE, CLICKS)).toBeCloseTo(140, 0);
  });

  it('says so when the microphone did not hear the clicks', () => {
    expect(measureLatency(recording(100, { level: 0 }), RATE, CLICKS)).toBeNull();
    expect(measureLatency(recording(100, { missing: [0, 1, 2, 3, 4] }), RATE, CLICKS)).toBeNull();
  });
});
