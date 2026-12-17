import { describe, expect, it } from 'vitest';
import { activeLanes, automationEvents, controlTarget, reach, valueAt } from '@/project/automation';

const points = [
  { tick: 100, value: -10 },
  { tick: 300, value: 0 },
  { tick: 300, value: -20 }, // a step
  { tick: 500, value: -20 },
];

describe('automation', () => {
  it('reaches through a smart control to what it turns, each between its two ends', () => {
    const controls = [
      {
        id: 'k',
        name: 'Room',
        value: 0,
        maps: [
          { target: 'insert:r:mix' as const, from: 0, to: 60 },
          { target: 'volume' as const, from: -6, to: 0 },
        ],
      },
    ];
    expect(controlTarget('control:k')).toBe('k');
    expect(controlTarget('insert:r:mix')).toBeUndefined();
    const reached = reach('control:k', controls);
    expect(reached.map((r) => [r.target, r.scale(0.5)])).toEqual([
      ['insert:r:mix', 30],
      ['volume', -3],
    ]);
    expect(reach('pan', controls).map((r) => [r.target, r.scale(0.2)])).toEqual([['pan', 0.2]]);
    expect(reach('control:gone', controls)).toEqual([]);
  });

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
