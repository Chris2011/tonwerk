import { describe, expect, it } from 'vitest';
import { timelineOf } from '@/project/timeline';
import { PPQ } from '@/project/types';

const timeline = (tempoMap: { tick: number; bpm: number; ramp?: boolean }[]) => timelineOf({ ppq: PPQ, tempoMap, meterMap: [] });

describe('the timeline', () => {
  it('jumps from one tempo to the next', () => {
    const t = timeline([
      { tick: 0, bpm: 120 },
      { tick: PPQ * 4, bpm: 60 },
    ]);
    expect(t.ms(PPQ * 4)).toBe(2000);
    expect(t.ms(PPQ * 5)).toBe(3000);
    expect(t.tick(3000)).toBe(PPQ * 5);
  });

  it('glides along a ramp: a bar from 60 to 120 takes 4 · ln 2 / (60/60) seconds, and back again', () => {
    const t = timeline([
      { tick: 0, bpm: 60, ramp: true },
      { tick: PPQ * 4, bpm: 120 },
    ]);
    // the integral of 60/bpm over four beats whose bpm grows from 60 to 120
    expect(t.ms(PPQ * 4)).toBeCloseTo(4000 * Math.log(2), 6);
    // after the ramp steady at 120
    expect(t.ms(PPQ * 5) - t.ms(PPQ * 4)).toBeCloseTo(500, 6);
    for (const tick of [0, 100, PPQ * 2, PPQ * 4 - 1, PPQ * 6]) {
      expect(t.tick(t.ms(tick))).toBeCloseTo(tick, 6);
    }
    // a ramp down is the same, the other way
    const down = timeline([
      { tick: 0, bpm: 120, ramp: true },
      { tick: PPQ * 4, bpm: 60 },
    ]);
    expect(down.ms(PPQ * 4)).toBeCloseTo(4000 * Math.log(2), 6);
  });

  it('a ramp at the last change, or to the same tempo, is steady', () => {
    expect(timeline([{ tick: 0, bpm: 120, ramp: true }]).ms(PPQ)).toBe(500);
    expect(
      timeline([
        { tick: 0, bpm: 90, ramp: true },
        { tick: PPQ, bpm: 90 },
      ]).ms(PPQ * 2),
    ).toBeCloseTo((2 * 60_000) / 90, 6);
  });
});
