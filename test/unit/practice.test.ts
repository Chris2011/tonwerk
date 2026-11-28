import { describe, expect, it } from 'vitest';
import { loopTicks, nextSpeed } from '@/plugins/builtin/tab-player/practice';

describe('practice tools', () => {
  it('each pass is 5 % faster, up to the target – a faster tempo stays', () => {
    expect(nextSpeed(0.6)).toBe(0.65);
    expect(nextSpeed(0.98)).toBe(1);
    expect(nextSpeed(1)).toBe(1);
    expect(nextSpeed(1.2)).toBe(1.2);
    expect(nextSpeed(0.5, 0.7)).toBe(0.55);
  });

  it('a loop spans both tapped bars, in either order', () => {
    const bars = [0, 3840, 7680].map((start) => ({ start, duration: 3840 }));
    expect(loopTicks(bars, 0, 1)).toEqual({ startTick: 0, endTick: 7680 });
    expect(loopTicks(bars, 2, 1)).toEqual({ startTick: 3840, endTick: 11520 });
    expect(loopTicks(bars, 1, 1)).toEqual({ startTick: 3840, endTick: 7680 });
  });
});
