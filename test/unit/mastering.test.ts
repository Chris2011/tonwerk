import { describe, expect, it } from 'vitest';
import { CHARACTERS, characterOf } from '@/plugins/builtin/mastering/chain';
import { fitGain } from '@/plugins/builtin/mastering/fit';
import { EFFECTS } from '@/plugins/builtin/fx-basic/effects';

describe('mastering', () => {
  it('knows the character the master is at, or that it was turned by hand', () => {
    const warm = CHARACTERS.find((c) => c.id === 'warm')!.chain.map((s) => ({
      effect: s.effect,
      params: { ...s.params } as Record<string, number>,
    }));
    expect(characterOf([])).toBeUndefined();
    expect(characterOf(warm)).toBe('warm');
    // the limiter's gain belongs to the song
    warm[2]!.params.gain = 7;
    expect(characterOf(warm)).toBe('warm');
    warm[2]!.params.ceiling = -3;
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

  it('finds the gain for a loudness, though a limiter that works hard makes it less loud each dB', async () => {
    const played: number[] = [];
    const song = async (gain: number) => {
      played.push(gain);
      const loud = -24 + gain;
      return loud > -18 ? -18 + (loud + 18) * 0.5 : loud;
    };
    const fitted = await fitGain(song, -14);
    expect(Math.abs(fitted!.loudness + 14)).toBeLessThan(0.3);
    expect(played.length).toBeLessThanOrEqual(5);
    // no way there: as near as the knob goes
    expect((await fitGain(async (gain) => -60 + gain, -14))!.gain).toBe(24);
    expect(await fitGain(async () => -Infinity, -14)).toBeUndefined();
  });
});
