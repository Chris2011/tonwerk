import { describe, expect, it } from 'vitest';
import { FRAMES_PER_PEAK, PPQ, timelineOf } from '@/plugin-api';
import { barLines, nextTick, snapTick, wavePath } from '@/plugins/builtin/studio/arrange';
import { takeOf } from '@/plugins/builtin/studio/take';

describe('a recording in the song', () => {
  const recording = { firstFrame: 1000, frames: 5000, sampleRate: 1000 };

  it('begins where the player heard the song begin: after the count-in and the way through the air', () => {
    // the microphone runs since second 1, the song begins at second 3, its sound arrives 0.12 s later
    expect(takeOf(recording, 3, 0.12)).toEqual({ offset: 2120, length: 2880 });
  });

  it('never begins before the microphone did', () => {
    expect(takeOf(recording, 0.5, 0)).toEqual({ offset: 0, length: 5000 });
  });

  it('is none when it was stopped in the count-in, or at once', () => {
    expect(takeOf(recording, 8, 0)).toBeUndefined();
    expect(takeOf(recording, 5.9, 0)).toBeUndefined();
  });
});

describe('the grid', () => {
  // a bar of 3/4, then 4/4
  const timeline = timelineOf({
    ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 120 }],
    meterMap: [
      { bar: 0, numerator: 3, denominator: 4 },
      { bar: 1, numerator: 4, denominator: 4 },
    ],
  });
  const BAR2 = 3 * PPQ;

  it('snaps to bars, beats and half beats, or not at all', () => {
    expect(snapTick(1000, 'beat', timeline)).toBe(PPQ);
    expect(snapTick(1300, 'half', timeline)).toBe(PPQ * 1.5);
    expect(snapTick(BAR2 - 100, 'bar', timeline)).toBe(BAR2);
    expect(snapTick(BAR2 + 5 * PPQ, 'bar', timeline)).toBe(BAR2 + 4 * PPQ);
    expect(snapTick(1234, 'off', timeline)).toBe(1234);
    expect(snapTick(-50, 'off', timeline)).toBe(0);
  });

  it('steps from line to line, over a change of meter too', () => {
    expect(nextTick(0, 1, 'bar', timeline)).toBe(BAR2);
    expect(nextTick(BAR2, 1, 'bar', timeline)).toBe(BAR2 + 4 * PPQ);
    expect(nextTick(BAR2, -1, 'bar', timeline)).toBe(0);
    expect(nextTick(100, 1, 'beat', timeline)).toBe(PPQ);
    expect(nextTick(100, -1, 'beat', timeline)).toBe(0);
    expect(nextTick(0, -1, 'beat', timeline)).toBe(0);
    expect(nextTick(PPQ, 1, 'off', timeline)).toBeCloseTo(PPQ + 19.2);
  });

  it('draws bar lines, fewer when they are close', () => {
    expect(barLines(timeline, 6, 0.1)).toEqual([
      { bar: 0, at: 0 },
      { bar: 1, at: 1.5 },
      { bar: 2, at: 3.5 },
      { bar: 3, at: 5.5 },
    ]);
    expect(barLines(timeline, 6, 3).map((l) => l.bar)).toEqual([0, 2]);
  });
});

describe('a waveform', () => {
  it('draws the part of the recording the clip shows', () => {
    const peaks = Int16Array.from([-100, 100, -32767, 32767, -16384, 0, 0, 0]);
    expect(wavePath(peaks, FRAMES_PER_PEAK, 2 * FRAMES_PER_PEAK, 2)).toBe('M0 -1.000L1 -0.010L1 0.500L0 1.000Z');
  });

  it('is a thin line where the recording has ended', () => {
    expect(wavePath(new Int16Array(0), 0, 1000, 2)).toBe('M0 -0.010L1 -0.010L1 0.010L0 0.010Z');
  });
});
