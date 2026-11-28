import { describe, expect, it } from 'vitest';
import { stringState } from '@/plugins/builtin/tuner/stringLook';
import { GRACE_MS, TunedStrings, TUNED_CENTS } from '@/plugins/builtin/tuner/tunedStrings';
import type { TunerTarget } from '@/plugins/builtin/tuner/tunerTarget';

const at = (stringIndex: number | null, cents: number): TunerTarget => ({ stringIndex, name: 'A2', cents, inTune: Math.abs(cents) <= 3 });

describe('TunedStrings', () => {
  it('counts a string only after it stayed close for the hold time – with a little tolerance', () => {
    const strings = new TunedStrings(600);
    expect(strings.update(at(1, 1), 0)).toBe(false);
    expect(strings.update(at(1, -TUNED_CENTS), 400)).toBe(false); // just outside the needle's green, still close
    expect(strings.update(at(1, 2), 650)).toBe(true);
    expect(strings.update(at(1, 1), 900)).toBe(false); // already counted
    expect(strings.list()).toEqual([1]);
  });

  it('forgives a short dropout as the string rings out, but not a long one', () => {
    const strings = new TunedStrings(600);
    strings.update(at(2, 1), 0);
    strings.update(null, 150); // a gap
    strings.update(at(2, 12), 200); // one stray estimate
    expect(strings.update(at(2, 1), 650)).toBe(true);

    strings.update(at(3, 1), 1000);
    strings.update(at(3, 20), 1100);
    strings.update(at(3, 20), 1100 + GRACE_MS + 50); // clearly off: start over
    strings.update(at(3, 1), 1500);
    expect(strings.update(at(3, 1), 1900)).toBe(false); // only 400 ms since it came back
    expect(strings.update(at(3, 1), 2150)).toBe(true);
  });

  it('starts over when another string sounds or the reference tone plays', () => {
    const strings = new TunedStrings(600);
    strings.update(at(4, 1), 0);
    strings.update(at(5, 1), 300);
    expect(strings.update(at(5, 1), 700)).toBe(false); // string 5 only 400 ms
    strings.interrupt();
    strings.update(at(5, 1), 800);
    expect(strings.update(at(5, 1), 1200)).toBe(false);
    expect(strings.update(at(5, 1), 1400)).toBe(true);
    expect(strings.list()).toEqual([5]);
    strings.reset();
    expect(strings.list()).toEqual([]);
  });
});

describe('stringState', () => {
  it('shows a tuned string green even while it is still being played', () => {
    expect(stringState(1, 1, [1])).toBe('tuned');
    expect(stringState(1, 1, [])).toBe('active');
    expect(stringState(2, 1, [])).toBe('open');
  });
});
