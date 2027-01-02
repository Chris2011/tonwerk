import type { ServiceMap } from '@/plugin-api';

type Theory = ServiceMap['theory'];
export type SongKey = { tonic: number; mode: 'major' | 'minor' };
/** A note of a tune, in ticks of the song. */
export interface TuneNote {
  tick: number;
  durationTicks: number;
  pitch: number;
}
/** A stretch that gets one chord. */
export interface Stretch {
  start: number;
  end: number;
}
export const COLOURS = ['plain', 'sevenths'] as const;
export type Colour = (typeof COLOURS)[number];

/** How well each step above the tonic fits a key: the listening tests of Krumhansl and Kessler (1982). */
const PROFILES = {
  major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
} as const;
const MODES = ['major', 'minor'] as const;
const pc = (pitch: number) => ((pitch % 12) + 12) % 12;
const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** The key a tune is in: what its notes weigh, and the one it ends on. */
export function findKey(notes: readonly TuneNote[]): SongKey {
  const weights = Array.from({ length: 12 }, () => 0);
  notes.forEach((n) => (weights[pc(n.pitch)]! += n.durationTicks));
  const all = sum(weights) || 1;
  const last = [...notes].sort((a, b) => a.tick - b.tick).at(-1);
  const fits = MODES.flatMap((mode) =>
    weights.map((_, tonic) => {
      const profile = PROFILES[mode];
      const mean = sum(profile) / 12;
      const spread = Math.sqrt(sum(profile.map((p) => (p - mean) ** 2)));
      const fit = sum(weights.map((w, i) => (w / all) * (profile[pc(i - tonic)]! - mean))) / spread;
      return { tonic, mode, fit: fit + (last && pc(last.pitch) === tonic ? 0.06 : 0) };
    }),
  );
  const { tonic, mode } = fits.reduce((best, k) => (k.fit > best.fit ? k : best));
  return { tonic, mode };
}

/** Where a chord likes to go, by its place in the key. */
const NEXT: Record<SongKey['mode'], Record<number, readonly number[]>> = {
  major: { 1: [4, 5, 6, 2], 2: [5], 3: [6, 4], 4: [1, 5, 2], 5: [1, 6], 6: [4, 2, 5], 7: [1] },
  minor: { 1: [4, 5, 6, 7], 2: [5], 3: [6, 7, 4], 4: [1, 5, 7], 5: [1, 6], 6: [7, 3, 4], 7: [3, 1] },
};
/** What a chord loses that is seldom meant. */
const SELDOM: Record<SongKey['mode'], Record<number, number>> = { major: { 3: 0.35, 7: 1.5 }, minor: { 2: 1.5, 5: 0.2 } };

function chordsOf(key: SongKey, colour: Colour, { keyFor, keyChords, chordTones }: Theory) {
  const own = keyChords(keyFor(key.tonic, key.mode));
  const plain = colour === 'plain';
  const chords = own.map(({ degree, symbol, triad }) => {
    const leads = degree === (key.mode === 'major' ? 5 : 7);
    return { degree, symbol: plain || triad === 'diminished' ? symbol : `${symbol}${triad === 'major' && !leads ? 'maj7' : '7'}` };
  });
  if (key.mode === 'minor') {
    // the major chord on the fifth, with the leading note
    chords.push({ degree: 5, symbol: `${own[4]!.root.name}${plain ? '' : '7'}` });
  }
  return chords.map((c) => ({ ...c, tones: chordTones(c.symbol)!.tones }));
}

/**
 * A chord for each stretch of a tune: those whose notes are heard in it, in an order chords like to take, home at the
 * end. The best way through all of them (Viterbi). `not`: a chord for each stretch that is not wanted again.
 */
export function findChords(
  notes: readonly TuneNote[],
  stretches: readonly Stretch[],
  key: SongKey,
  theory: Theory,
  { colour = 'plain', beat = 960, not = [] }: { colour?: Colour; beat?: number; not?: readonly string[] } = {},
): string[] {
  const chords = chordsOf(key, colour, theory);
  const fit = (tones: readonly number[], { start, end }: Stretch): number => {
    let [good, all] = [0, 0];
    for (const n of notes) {
      const heard = Math.min(n.tick + n.durationTicks, end) - Math.max(n.tick, start);
      if (heard > 0) {
        // what begins on a beat counts more than what passes by, most of all at the start of the stretch
        const at = n.tick - start;
        const weight = heard * (at <= 0 ? 2 : at % beat === 0 ? 1.4 : 1);
        good += tones.includes(pc(n.pitch)) ? weight : -weight;
        all += weight;
      }
    }
    return all ? (good / all) * 2 : 0;
  };
  const move = (from: number, to: number) => (from === to ? -0.25 : NEXT[key.mode][from]!.includes(to) ? 0.35 : -0.35);
  let best = chords.map(() => ({ score: 0, way: [] as number[] }));
  stretches.forEach((stretch, i) => {
    const last = i === stretches.length - 1;
    best = chords.map(({ degree, symbol, tones }, c) => {
      const home = degree === 1 ? (i === 0 ? 0.5 : 0) + (last ? 1 : 0) : 0;
      // the end may stay: other chords lead home too
      const again = symbol === not[i] && !(last && degree === 1) ? 1 : 0;
      const here = fit(tones, stretch) + home - again - (SELDOM[key.mode][degree] ?? 0);
      const ways = best.map(({ score, way }, f) => ({ score: score + (i ? move(chords[f]!.degree, degree) : 0), way }));
      const { score, way } = ways.reduce((a, b) => (b.score > a.score ? b : a));
      return { score: score + here, way: [...way, c] };
    });
  });
  return best.reduce((a, b) => (b.score > a.score ? b : a)).way.map((c) => chords[c]!.symbol);
}
