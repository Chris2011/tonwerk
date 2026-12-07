import { describe, expect, it } from 'vitest';
import { checkedGuide, GUIDE_STEPS, type GuideState } from '../../plugins/keys/src/guide';

const state = (key: string, signature = 0, actions: string[] = []): GuideState => ({ key, signature, actions: new Set(actions) });
const done = (id: string, s: GuideState) => GUIDE_STEPS.find((step) => step.id === id)!.done(s);

describe('keys guide', () => {
  it('ticks each task off when it is done on the page', () => {
    expect(done('listen', state('C'))).toBe(false);
    expect(done('listen', state('C', 0, ['C:scale']))).toBe(true);
    expect(done('sharp', state('G', 1))).toBe(true);
    expect(done('chords', state('G', 1, ['G:chord:4']))).toBe(false);
    expect(done('chords', state('G', 1, ['G:chord:5']))).toBe(true);
    expect(done('minor', state('Em', 1))).toBe(true);
    expect(done('circle', state('D', 2))).toBe(true);
    expect(done('flats', state('Cm', -3))).toBe(true);
    expect(done('finder', state('A', 3, ['finder']))).toBe(true);
  });

  it('keeps stored progress in range', () => {
    expect(checkedGuide({ step: 99, done: ['listen', 'gone'], hidden: true })).toEqual({
      step: GUIDE_STEPS.length,
      done: ['listen'],
      hidden: true,
    });
    expect(checkedGuide(undefined as never)).toEqual({ step: 0, done: [], hidden: false });
  });
});
