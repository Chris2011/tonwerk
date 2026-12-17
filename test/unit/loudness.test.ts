import { describe, expect, it } from 'vitest';
import { measureLoudness } from '@/plugins/builtin/export-audio/loudness';

const RATE = 48000;
const sine = (seconds: number, db: number, hz = 1000, phase = 0) =>
  Float32Array.from({ length: seconds * RATE }, (_, i) => 10 ** (db / 20) * Math.sin((2 * Math.PI * hz * i) / RATE + phase));

describe('loudness', () => {
  it('a stereo sine of 1 kHz at −23 dBFS is −23 LUFS (EBU Tech 3341)', () => {
    const tone = sine(20, -23);
    const { integrated, truePeak } = measureLoudness([tone, tone], RATE);
    expect(integrated).toBeCloseTo(-23, 1);
    expect(truePeak).toBeCloseTo(-23, 1);
  });

  it('20 s at −20 then 20 s at −30 LUFS: a range of 10 LU (EBU Tech 3342)', () => {
    const tone = new Float32Array(40 * RATE);
    tone.set(sine(20, -20));
    tone.set(sine(20, -30), 20 * RATE);
    expect(measureLoudness([tone, tone], RATE).range).toBeCloseTo(10, 0);
  });

  it('finds the peak between the samples', () => {
    // a quarter of the rate, 45° off: every sample at 0.707, the wave itself reaches 1
    const tone = sine(1, 0, RATE / 4, Math.PI / 4);
    expect(Math.max(...tone)).toBeCloseTo(Math.SQRT1_2, 3);
    expect(measureLoudness([tone], RATE).truePeak).toBeGreaterThan(-0.5);
  });

  it('silence has no loudness', () => {
    expect(measureLoudness([new Float32Array(RATE)], RATE).integrated).toBe(-Infinity);
  });
});

describe('normalising to a target', () => {
  it('turns the mix to the target, but never a peak over −1 dBTP', async () => {
    const { gainFor } = await import('@/plugins/builtin/export-audio/exportAudio');
    expect(gainFor({ integrated: -20, range: 5, truePeak: -10 }, -14)).toBe(6);
    expect(gainFor({ integrated: -10, range: 5, truePeak: 0 }, -14)).toBe(-4);
    // louder would clip: only up to the ceiling
    expect(gainFor({ integrated: -20, range: 5, truePeak: -3 }, -14)).toBe(2);
    expect(gainFor({ integrated: -20, range: 5, truePeak: -3 })).toBe(0);
    expect(gainFor({ integrated: -Infinity, range: 0, truePeak: -200 }, -14)).toBe(0);
  });
});
