import { expect, it } from 'vitest';
import { normaliseDb, peakOf, soundRanges } from '@/plugins/builtin/audio-tools/analyse';

it('finds the peak over all channels, and the gain that brings it to a target', () => {
  expect(peakOf([Float32Array.of(0.1, -0.5), Float32Array.of(0.25)])).toBe(0.5);
  expect(normaliseDb(0.5, -1)).toBeCloseTo(-1 + 6.0206, 3);
  expect(normaliseDb(0, -1)).toBe(0);
});

it('finds the sound between pauses, closes short gaps and keeps a little room around it', () => {
  const rate = 1000;
  // sound 100–300 ms, a short gap, 400–500 ms, a long gap, 1000–1100 ms
  const audio = new Float32Array(1200);
  for (const [a, b] of [
    [100, 300],
    [400, 500],
    [1000, 1100],
  ]) {
    audio.fill(0.5, a, b);
  }
  expect(soundRanges([audio], rate, { thresholdDb: -40, minSilenceMs: 250, padMs: 20 })).toEqual([
    { start: 80, end: 520 },
    { start: 980, end: 1120 },
  ]);
  expect(soundRanges([new Float32Array(500)], rate)).toEqual([]);
});
