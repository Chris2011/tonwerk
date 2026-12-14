import { describe, expect, it } from 'vitest';
import { normaliseDb, peakOf, soundRanges } from '@/plugins/builtin/audio-tools/analyse';
import { pitchShift, stretch } from '@/plugins/builtin/audio-tools/dsp';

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

describe('stretch and pitch', () => {
  const rate = 8000;
  const sine = (hz: number, seconds: number) =>
    Float32Array.from({ length: rate * seconds }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
  /** The frequency, from the zero crossings in the middle (the edges fade). */
  const hzOf = (audio: Float32Array) => {
    const part = audio.subarray(Math.round(audio.length * 0.2), Math.round(audio.length * 0.8));
    let crossings = 0;
    for (let i = 1; i < part.length; i++) {
      if (part[i - 1]! < 0 !== part[i]! < 0) {
        crossings++;
      }
    }
    return crossings / 2 / (part.length / rate);
  };

  it('makes audio longer or shorter and keeps its pitch', () => {
    const slower = stretch(sine(220, 1), 1.5, rate);
    expect(slower.length).toBe(12_000);
    expect(hzOf(slower)).toBeCloseTo(220, -1);
    const faster = stretch(sine(220, 1), 0.75, rate);
    expect(faster.length).toBe(6000);
    expect(hzOf(faster)).toBeCloseTo(220, -1);
  });

  it('makes audio higher or lower and keeps its length', () => {
    const up = pitchShift(sine(220, 1), 12, rate);
    expect(up.length).toBe(rate);
    expect(hzOf(up)).toBeCloseTo(440, -1);
    expect(hzOf(pitchShift(sine(220, 1), -5, rate))).toBeCloseTo(220 * 2 ** (-5 / 12), -1);
  });
});
