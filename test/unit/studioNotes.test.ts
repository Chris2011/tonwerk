import { describe, expect, it } from 'vitest';
import { PPQ, timelineOf } from '@/plugin-api';
import { notesOf } from '@/plugins/builtin/studio/notes';

// 120 bpm: a beat is half a second, 960 ticks
const timeline = timelineOf({ ppq: PPQ, tempoMap: [{ tick: 0, bpm: 120 }], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }] });
const at = { songTime: 10, startTick: PPQ * 4, latency: 0.05, timeline };

describe('notes played live', () => {
  it('lie in the clip where the player heard the song: the latency taken off', () => {
    expect(notesOf([{ pitch: 60, velocity: 90, on: 10.55, off: 10.8 }], { ...at, grid: 'off' })).toEqual([
      { tick: 960, durationTicks: 480, pitch: 60, velocity: 90 },
    ]);
  });

  it('snap their start to the grid, not their length', () => {
    expect(notesOf([{ pitch: 62, velocity: 70, on: 10.62, off: 11.07 }], { ...at, grid: 'beat' })).toEqual([
      { tick: 960, durationTicks: 864, pitch: 62, velocity: 70 },
    ]);
  });

  it('begin with the clip when played in the count-in, and are never shorter than a tick', () => {
    expect(notesOf([{ pitch: 64, velocity: 100, on: 9.5, off: 9.6 }], { ...at, grid: 'off' })).toEqual([
      { tick: 0, durationTicks: 1, pitch: 64, velocity: 100 },
    ]);
  });
});
