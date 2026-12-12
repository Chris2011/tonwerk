import { describe, expect, it } from 'vitest';
import { attempt, centsOff, GIVE_UP_S, HOLD_S, makeTask, RANGES } from '@/plugins/builtin/pitch-trainer/trainer';

/** A fixed sequence instead of chance. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe('tasks', () => {
  it('stay inside the range, away from its edges', () => {
    for (let k = 0; k < 200; k++) {
      for (const level of ['note', 'interval', 'phrase'] as const) {
        const task = makeTask(level, RANGES.tenor);
        for (const note of [...task.hear, ...task.targets]) {
          expect(note).toBeGreaterThanOrEqual(RANGES.tenor[0]);
          expect(note).toBeLessThanOrEqual(RANGES.tenor[1]);
        }
      }
    }
  });

  it('ask for an interval from the note heard, and a phrase in a major scale', () => {
    const interval = makeTask('interval', [48, 72], seq(0.7, 0.1, 0.5)); // a fifth (index 4), up
    expect(interval.targets[0]! - interval.hear[0]!).toBe(interval.interval);
    expect(Math.abs(interval.interval!)).toBe(7);
    const phrase = makeTask('phrase', [48, 72], seq(0.3, 0.2, 0.5, 0.6));
    expect(phrase.hear).toEqual(phrase.targets);
    expect(phrase.targets).toHaveLength(3);
    const octave = makeTask('octave', [48, 72], seq(0.5));
    expect(octave.anyOctave).toBe(true);
  });
});

describe('judging', () => {
  it('measures cents, in any octave when asked', () => {
    expect(centsOff(440, 69)).toBeCloseTo(0);
    expect(centsOff(440 * 2 ** (30 / 1200), 69)).toBeCloseTo(30);
    expect(centsOff(220, 69)).toBeCloseTo(-1200);
    expect(centsOff(220 * 2 ** (-20 / 1200), 69, true)).toBeCloseTo(-20);
  });

  it('a hit once it held long enough – an interruption starts the hold anew', () => {
    let state = attempt({ held: 0, tried: 0 }, 10, 0.4, 30);
    state = attempt(state, 80, 0.1, 30); // out of the green
    expect(state.held).toBe(0);
    state = attempt(state, 5, HOLD_S - 0.01, 30);
    expect(state.result).toBeUndefined();
    expect(attempt(state, -12, 0.05, 30).result).toBe('hit');
  });

  it('a miss when it takes too long, with how far off it was', () => {
    const state = attempt({ held: 0, tried: GIVE_UP_S - 0.05, last: 60 }, null, 0.1, 30);
    expect(state).toMatchObject({ result: 'miss', last: 60 });
  });
});
