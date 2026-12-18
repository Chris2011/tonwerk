export const LIMITER = 'fx-basic.limiter';

/**
 * The characters of the mastering assistant: each an EQ, a compressor and a limiter on the whole mix, in this order, and
 * the loudness (LUFS) the limiter's gain is found for.
 */
export const CHARACTERS = [
  {
    id: 'clear',
    loudness: -14,
    chain: [
      { effect: 'fx-basic.eq', params: { low: -1, mid: -2, midFreq: 400, high: 2 } },
      { effect: 'fx-basic.compressor', params: { threshold: -18, ratio: 2, attack: 20, release: 200, makeup: 2 } },
      { effect: LIMITER, params: { ceiling: -1 } },
    ],
  },
  {
    id: 'warm',
    loudness: -14,
    chain: [
      { effect: 'fx-basic.eq', params: { low: 2, mid: 0, midFreq: 1000, high: -1.5 } },
      { effect: 'fx-basic.compressor', params: { threshold: -20, ratio: 2, attack: 30, release: 300, makeup: 2 } },
      { effect: LIMITER, params: { ceiling: -1 } },
    ],
  },
  {
    id: 'loud',
    loudness: -10,
    chain: [
      { effect: 'fx-basic.eq', params: { low: 1, mid: 0, midFreq: 1000, high: 1 } },
      { effect: 'fx-basic.compressor', params: { threshold: -24, ratio: 4, attack: 10, release: 120, makeup: 4 } },
      { effect: LIMITER, params: { ceiling: -1 } },
    ],
  },
] as const;

export type Character = (typeof CHARACTERS)[number]['id'];

interface Slot {
  readonly effect: string;
  readonly params: Readonly<Record<string, number>>;
}

/**
 * The character the master's effects are – none when there are none, `own` when they were changed by hand (the
 * limiter's gain belongs to the song, not to the character).
 */
export function characterOf(inserts: readonly Slot[]): Character | 'own' | undefined {
  if (!inserts.length) {
    return undefined;
  }
  const same = (a: readonly Slot[], b: readonly Slot[]) =>
    a.length === b.length &&
    a.every((s, i) => s.effect === b[i]!.effect && Object.entries(b[i]!.params).every(([k, v]) => s.params[k] === v));
  return CHARACTERS.find((c) => same(inserts, c.chain))?.id ?? 'own';
}
