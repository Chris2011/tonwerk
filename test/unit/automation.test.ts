import { describe, expect, it } from 'vitest';
import { activeLanes, automationEvents, valueAt } from '@/project/automation';

const points = [
  { tick: 100, value: -10 },
  { tick: 300, value: 0 },
  { tick: 300, value: -20 }, // a step
  { tick: 500, value: -20 },
];

describe('automation', () => {
  it('is a straight line between points, held before the first and after the last', () => {
    expect(valueAt(points, 0)).toBe(-10);
    expect(valueAt(points, 200)).toBe(-5);
    expect(valueAt(points, 400)).toBe(-20);
    expect(valueAt(points, 9999)).toBe(-20);
    expect(valueAt([], 50)).toBe(0);
  });

  it('gives the values to ramp to in a stretch: its ends, its points, and between them when asked', () => {
    // one tick a second, to keep it readable
    const ticks = { secondsAt: (t: number) => t, tickAt: (s: number) => s };
    expect(automationEvents(points, ticks, 150, 450)).toEqual([
      { at: 150, value: -7.5 },
      { at: 300, value: 0 },
      { at: 450, value: -20 },
    ]);
    expect(automationEvents(points, ticks, 100, 200, 25).map((e) => e.at)).toEqual([100, 125, 150, 175, 200]);
  });

  it('only lanes with points move anything', () => {
    expect(
      activeLanes([
        { target: 'pan', points: [] },
        { target: 'volume', points },
      ]).map((l) => l.target),
    ).toEqual(['volume']);
    expect(activeLanes(undefined)).toEqual([]);
  });
});
