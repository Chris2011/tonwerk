import { describe, expect, it } from 'vitest';
import { CHARACTERS, characterOf } from '@/plugins/builtin/mastering/chain';
import { EFFECTS } from '@/plugins/builtin/fx-basic/effects';

describe('mastering', () => {
  it('knows the character the master is at, or that it was turned by hand', () => {
    const warm = CHARACTERS.find((c) => c.id === 'warm')!.chain.map((s) => ({
      effect: s.effect,
      params: { ...s.params } as Record<string, number>,
    }));
    expect(characterOf([])).toBeUndefined();
    expect(characterOf(warm)).toBe('warm');
    warm[2]!.params.gain = 1;
    expect(characterOf(warm)).toBe('own');
  });

  it('builds its chains from knobs the effects have, inside their ranges', () => {
    for (const { chain } of CHARACTERS) {
      for (const { effect, params } of chain) {
        const type = EFFECTS.find((e) => e.id === effect)!;
        for (const [knob, value] of Object.entries(params)) {
          const param = type.params.find((p) => p.id === knob)!;
          expect(value).toBeGreaterThanOrEqual(param.min);
          expect(value).toBeLessThanOrEqual(param.max);
        }
      }
    }
  });
});
