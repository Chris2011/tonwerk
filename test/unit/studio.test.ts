import { describe, expect, it } from 'vitest';
import { FRAMES_PER_PEAK, nextTick, PPQ, snapTick, timelineOf } from '@/plugin-api';
import { barLines, reshape } from '@/plugins/builtin/studio/arrange';
import { wavePath } from '@/shared/ui/waveform';
import { dropAt, newPart } from '@/plugins/builtin/studio/sections';
import { passesOf, punchAt, takeOf } from '@/plugins/builtin/studio/take';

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
    expect(wavePath(peaks, FRAMES_PER_PEAK, 2 * FRAMES_PER_PEAK, 2, FRAMES_PER_PEAK)).toBe('M0 -1.000L1 -0.010L1 0.500L0 1.000Z');
  });

  it('is a thin line where the recording has ended', () => {
    expect(wavePath(new Int16Array(0), 0, 1000, 2)).toBe('M0 -0.010L1 -0.010L1 0.010L0 0.010Z');
  });
});

describe('trimming and fading', () => {
  // 4/4 at 120: a beat is half a second, at a rate of 1000 500 samples
  const timeline = timelineOf({ ppq: PPQ, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }] });
  const limits = { rate: 1000, frames: 4000, grid: 'beat' as const, timeline };
  const clip = { startTick: PPQ * 2, offsetSamples: 1000, lengthSamples: 2000, fadeInSamples: 300, fadeOutSamples: 300 };

  it('moves the start on the grid and keeps the audio where it was in the song', () => {
    expect(reshape(clip, 'start', 0.6, limits)).toEqual({ ...clip, startTick: PPQ * 3, offsetSamples: 1500, lengthSamples: 1500 });
    // not before the audio begins
    expect(reshape(clip, 'start', -5, limits)).toEqual({ ...clip, startTick: 0, offsetSamples: 0, lengthSamples: 3000 });
  });

  it('moves the end on the grid, not past the audio, and never makes it shorter than a moment', () => {
    expect(reshape(clip, 'end', -0.4, limits)).toMatchObject({ lengthSamples: 1500 });
    expect(reshape(clip, 'end', 9, limits)).toMatchObject({ lengthSamples: 3000 });
    expect(reshape(clip, 'end', -9, limits)).toMatchObject({ lengthSamples: 20, fadeInSamples: 20, fadeOutSamples: 0 });
  });

  it('lengthens fades freely, as far as the other leaves room', () => {
    expect(reshape(clip, 'fadeIn', 0.123, limits)).toMatchObject({ fadeInSamples: 423 });
    expect(reshape(clip, 'fadeIn', 5, limits)).toMatchObject({ fadeInSamples: 1700 });
    expect(reshape(clip, 'fadeOut', -0.2, limits)).toMatchObject({ fadeOutSamples: 500 });
    expect(reshape(clip, 'fadeOut', 1, limits)).toMatchObject({ fadeOutSamples: 0 });
  });
});

describe('passes of a loop', () => {
  it('are a loop long each, from where each began, a short last one left out', () => {
    // the microphone since frame 1000, the loop of 2 s first heard at second 3 (+0.1 on the way)
    const recording = { firstFrame: 1000, frames: 7400, sampleRate: 1000 };
    expect(passesOf(recording, 3, 0.1, 2)).toEqual([
      { offset: 2100, length: 2000 },
      { offset: 4100, length: 2000 },
      { offset: 6100, length: 1300 },
    ]);
    expect(passesOf({ ...recording, frames: 6400 }, 3, 0.1, 2)).toHaveLength(2);
  });
});

describe('song parts', () => {
  it('puts a new part at the playhead, after the part it is in, up to the next one', () => {
    const parts = [
      { start: 0, end: 4 },
      { start: 6, end: 10 },
    ];
    expect(newPart(parts, 2)).toEqual({ start: 4, end: 6 });
    expect(newPart(parts, 12)).toEqual({ start: 12, end: 16 });
    expect(newPart([], 0)).toEqual({ start: 0, end: 4 });
  });

  it('drops a part between others, never inside one', () => {
    const parts = [
      { start: 0, end: 2 },
      { start: 2, end: 4 },
      { start: 4, end: 8 },
    ];
    const first = parts[0]!;
    expect(dropAt(parts, first, 0)).toBeUndefined();
    // behind the second: it starts at bar 2 of the song once moved
    expect(dropAt(parts, first, 2)).toBe(4);
    // into the middle of the third: to its nearer edge
    expect(dropAt(parts, first, 3)).toBe(4);
    expect(dropAt(parts, first, 5)).toBe(8);
    expect(dropAt(parts, parts[2]!, 3)).toBe(2);
  });
});

describe('a punch', () => {
  it('finds a moment of the song in the recording, or says it is not there', () => {
    const recording = { firstFrame: 1000, frames: 5000, sampleRate: 1000 };
    // the song began at second 3, heard 0.12 s later; the punch is 1.5 s into it
    expect(punchAt(recording, 3, 0.12, 1.5)).toBe(3620);
    expect(punchAt(recording, 3, 0.12, 4)).toBeUndefined();
  });
});
