import { chordTonesOf, PPQ, type Lyric, type Note, type ServiceMap, type Timeline } from '@/plugin-api';
import type { SongKey } from './harmony';
import type { Mood, Place, PlacedLine } from './places';

/** From its lowest to its highest note. */
export const VOICES = { low: [45, 62], middle: [53, 69], high: [60, 77] } as const;
export type Voice = keyof typeof VOICES;

export interface Singing {
  timeline: Timeline;
  key: SongKey;
  chordAt(tick: number): string;
  mood: Mood;
  voice: Voice;
  /** Which of the many tunes there are for the same words. */
  take: number;
}

/** Chance that stays the same: 0 … 1 for a text (FNV-1a, its bits mixed once more). */
function chance(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

/** How much weight a moment of a bar has: its first beat most, then its middle, the other beats, what lies between. */
function weightOf(tick: number, { numerator, denominator }: { numerator: number; denominator: number }): number {
  const beat = (PPQ * 4) / denominator;
  // six eight is counted in two
  const group = denominator === 8 && numerator % 3 === 0 && numerator > 3 ? beat * 3 : numerator >= 4 && numerator % 2 === 0 ? beat * 2 : 0;
  return !tick ? 3 : group && tick % group === 0 ? 2 : tick % PPQ === 0 ? 1 : tick % (PPQ / 2) === 0 ? 0.2 : -0.5;
}

interface Beat {
  tick: number;
  durationTicks: number;
  weight: number;
}
/**
 * When each syllable of a line is sung: strong ones on strong beats, evenly, and a breath at the end. The best of all
 * ways to put them in the line's bars, with a little chance in it.
 */
function rhythm({ sung, startBar, bars }: PlacedLine, { timeline, mood }: Singing, by: string): Beat[] {
  const start = timeline.barStart(startBar);
  const length = timeline.barStart(startBar + bars) - start;
  const quarters = length / PPQ;
  // eighths, and smaller steps only for lines with many syllables
  const division = [2, 4, 8].find((d) => quarters * d * 0.9 >= sung.length) ?? 8;
  const step = PPQ / division;
  const steps = Math.round(length / step);
  const weights = Array.from({ length: steps }, (_, s) => {
    const bar = timeline.bar(start + s * step);
    return weightOf(start + s * step - timeline.barStart(bar), timeline.meter(bar));
  });
  const apart = Math.max(1, Math.min((steps - division) / sung.length, mood === 'calm' ? division * 1.5 : division));
  const own = (i: number, s: number) =>
    (sung[i]!.strong ? weights[s]! : Math.min(0, weights[s]!) - 0.4 * Math.max(0, weights[s]!)) +
    0.45 * chance(`${by}|${i}|${s}`) -
    (i ? 0 : (s / division) * 0.5) -
    (i === sung.length - 1 && steps - s < division ? 1.5 : 0);
  let best = weights.map((_, s) => ({ score: own(0, s), way: [s] }));
  for (let i = 1; i < sung.length; i++) {
    best = weights.map((_, s) => {
      let found = { score: -Infinity, way: [] as number[] };
      for (let from = i - 1; from < s; from++) {
        const score = best[from]!.score - 0.9 * Math.log2((s - from) / apart) ** 2;
        if (score > found.score) {
          found = { score, way: best[from]!.way };
        }
      }
      return { score: found.score + own(i, s), way: [...found.way, s] };
    });
  }
  const { way } = best.reduce((a, b) => (b.score > a.score ? b : a));
  return way.map((s, i) => {
    const room = (way[i + 1] ?? steps) - s;
    // the last one leaves time to breathe
    const held =
      Math.min(room, division * 2) - (i === way.length - 1 && room > 1 && room <= division * 2 ? Math.min(room / 2, division / 2) : 0);
    return { tick: start + s * step, durationTicks: held * step, weight: weights[s]! };
  });
}

/** What a step to the next note costs, by its semitones: next door is free, a leap is rare. */
const leap = (semitones: number): number => [0.7, 0, 0, 0.4, 0.5, 1, 3, 1.3][semitones] ?? 2.5 + (semitones - 8) * 0.4;

/** Notes and words for one part: a tune over its chords that rises and falls with each line and comes to rest at the end. */
export function singPlace(place: Place, singing: Singing, { keyFor, keyScale }: ServiceMap['theory']): { notes: Note[]; words: Lyric[] } {
  const { key, voice, take } = singing;
  const scale = keyScale(keyFor(key.tonic, key.mode)).map((n) => n.pc);
  const [low, high] = VOICES[voice];
  // the chorus lies higher
  const middle = low + (high - low) * (place.kind === 'chorus' ? 0.55 : 0.35);
  const pitches = Array.from({ length: high - low + 1 }, (_, i) => low + i);
  // every second line is like the one two before, and parts of one kind are alike
  const beats = place.lines.flatMap((line, l) => {
    const by = `${take}|${place.kind}|${l % 2}`;
    return rhythm(line, singing, by).map((beat, i) => ({ ...beat, by: `${by}|${i}`, at: i / Math.max(1, line.sung.length - 1), line: l }));
  });
  let best = pitches.map(() => ({ cost: 0, way: [] as number[] }));
  beats.forEach((beat, n) => {
    const tones = chordTonesOf(singing.chordAt(beat.tick))?.tones ?? [];
    // a note of the chord that is not in the key takes the place of its neighbours: G♯ in A minor's E
    const strange = tones.filter((t) => !scale.includes(t));
    const fits = (pc: number) => tones.includes(pc) || (scale.includes(pc) && !strange.some((t) => [1, 11].includes((pc - t + 12) % 12)));
    const ends = beats[n + 1]?.line !== beat.line;
    const rests = n === beats.length - 1 && tones.includes(key.tonic);
    const target = middle + 4 * Math.sin(Math.PI * beat.at);
    const held = beat.weight >= 1 || beat.durationTicks >= PPQ;
    best = pitches.map((pitch) => {
      const pc = pitch % 12;
      const outside = tones.length && !tones.includes(pc) ? (ends ? 4 : held ? 2.2 : 0.3) : 0;
      const here =
        (fits(pc) ? 0 : 50) +
        outside +
        (rests && pc !== key.tonic ? 5 : 0) +
        0.15 * Math.abs(pitch - target) +
        1.6 * chance(`${beat.by}|${pitch}`);
      const ways = best.map(({ cost, way }, f) => ({ cost: cost + (n ? leap(Math.abs(pitch - pitches[f]!)) : 0), way }));
      const { cost, way } = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
      return { cost: cost + here, way: [...way, pitch] };
    });
  });
  const { way } = best.reduce((a, b) => (b.cost < a.cost ? b : a));
  const sung = place.lines.flatMap((line) => line.sung.map((syllable, i) => ({ ...syllable, line: !i })));
  return {
    notes: beats.map(({ tick, durationTicks, weight }, n) => ({
      tick,
      durationTicks,
      pitch: way[n]!,
      velocity: weight >= 2 ? 100 : weight >= 1 ? 92 : 84,
    })),
    words: beats.map(({ tick }, n) => ({
      tick,
      text: `${sung[n]!.text}${sung[n]!.more ? '' : ' '}`,
      ...(sung[n]!.line && { line: true }),
    })),
  };
}
