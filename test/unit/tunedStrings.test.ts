import { describe, expect, it } from 'vitest';
import { TunedStrings } from '@/plugins/tuner/tunedStrings';
import type { TunerTarget } from '@/plugins/tuner/tunerTarget';

const at = (stringIndex: number | null, inTune: boolean): TunerTarget => ({ stringIndex, name: 'A2', cents: inTune ? 1 : 12, inTune });

describe('TunedStrings', () => {
  it('counts a string only after it stayed in tune for the hold time', () => {
    const strings = new TunedStrings(600);
    expect(strings.update(at(1, true), 0)).toBe(false);
    expect(strings.update(at(1, true), 400)).toBe(false);
    expect(strings.update(at(1, true), 650)).toBe(true);
    expect(strings.update(at(1, true), 900)).toBe(false); // already counted
    expect(strings.list()).toEqual([1]);
  });

  it('starts over when the string leaves the green zone or another string sounds', () => {
    const strings = new TunedStrings(600);
    strings.update(at(2, true), 0);
    strings.update(at(2, false), 300); // the needle passed through
    strings.update(at(2, true), 400);
    expect(strings.update(at(2, true), 800)).toBe(false); // only 400 ms since it came back
    strings.update(at(3, true), 900);
    expect(strings.update(at(3, true), 1600)).toBe(true);
    expect(strings.update(null, 1700)).toBe(false);
    expect(strings.list()).toEqual([3]);
    strings.reset();
    expect(strings.list()).toEqual([]);
  });
});
