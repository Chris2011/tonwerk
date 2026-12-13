import { describe, expect, it } from 'vitest';
import { compClips, paint } from '@/project/comp';
import type { Take } from '@/project/types';

// a tick is a millisecond, a sample too (rate 1000): numbers read directly
const clock = { ms: (tick: number) => tick, tick: (ms: number) => ms };
let n = 0;
const newId = () => `c${++n}`;
const take = (id: string, offsetSamples: number): Take => ({
  id,
  name: id,
  clips: [{ id, sourceId: 'rec', startTick: 1000, offsetSamples, lengthSamples: 2000, gainDb: 0, fadeInSamples: 0, fadeOutSamples: 0 }],
});

describe('comp', () => {
  it('paints a part over others, cutting them and joining the same take', () => {
    const comp = [{ takeId: 'a', startTick: 0, endTick: 100 }];
    expect(paint(comp, { takeId: 'b', startTick: 40, endTick: 60 })).toEqual([
      { takeId: 'a', startTick: 0, endTick: 40 },
      { takeId: 'b', startTick: 40, endTick: 60 },
      { takeId: 'a', startTick: 60, endTick: 100 },
    ]);
    const twice = paint(paint(comp, { takeId: 'b', startTick: 40, endTick: 60 }), { takeId: 'a', startTick: 30, endTick: 70 });
    expect(twice).toEqual([{ takeId: 'a', startTick: 0, endTick: 100 }]);
    expect(comp).toEqual([{ takeId: 'a', startTick: 0, endTick: 100 }]);
  });

  it('builds clips from the parts, crossfaded where they meet', () => {
    const takes = [take('a', 0), take('b', 2000)];
    const comp = [
      { takeId: 'a', startTick: 1000, endTick: 2000 },
      { takeId: 'b', startTick: 2000, endTick: 3000 },
    ];
    expect(compClips(takes, comp, 20, clock, () => 1000, newId)).toMatchObject([
      { startTick: 1000, offsetSamples: 0, lengthSamples: 1010, fadeInSamples: 0, fadeOutSamples: 20 },
      { startTick: 1990, offsetSamples: 2990, lengthSamples: 1010, fadeInSamples: 20, fadeOutSamples: 0 },
    ]);
  });

  it('leaves out what lies outside a take, and fades no free edge', () => {
    const clips = compClips([take('a', 0)], [{ takeId: 'a', startTick: 500, endTick: 1500 }], 20, clock, () => 1000, newId);
    expect(clips).toMatchObject([{ startTick: 1000, offsetSamples: 0, lengthSamples: 500, fadeInSamples: 0, fadeOutSamples: 0 }]);
  });
});
