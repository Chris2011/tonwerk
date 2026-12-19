import type { DeepReadonly } from 'vue';
import { isChord } from '@/theory/chordSymbols';
import { AppError } from '@/shared/errors';
import type { Timeline } from './timeline';
import type { ChordEvent } from './types';

type Chords = DeepReadonly<ChordEvent[]>;

/** The chord that sounds at a tick, if any. */
export const chordAt = (chords: Chords, tick: number): string => chords.filter((c) => c.tick <= tick).at(-1)?.chord ?? '';

/** In order, and only where the chord changes. */
export function tidyChords(chords: Chords): ChordEvent[] {
  const sorted = [...chords].sort((a, b) => a.tick - b.tick);
  return sorted.filter((c, i) => c.chord !== (sorted[i - 1]?.chord ?? '')).map((c) => ({ ...c }));
}

/** The chords with those between two ticks in place of what was there; from `end` on it goes on as before. */
export function writeChords(chords: Chords, start: number, end: number, written: Chords): ChordEvent[] {
  return tidyChords([
    ...chords.filter((c) => c.tick < start),
    ...(written.some((c) => c.tick === start) ? [] : [{ tick: start, chord: '' }]),
    ...written.filter((c) => c.tick >= start && c.tick < end),
    ...(Number.isFinite(end) ? [{ tick: end, chord: chordAt(chords, end) }] : []),
    ...chords.filter((c) => c.tick > end),
  ]);
}

/** Ways to divide a bar of `beats`, the plainest first. */
const divisions = (beats: number) => [1, ...(beats % 2 ? [] : [2]), beats, beats * 2, beats * 4];
/** It goes on (`.` within a bar, `%` for all of one); no chord. */
const [HOLD, SAME, NONE] = ['.', '%', '-'] as const;

/** The chords as text, a bar after the other: `C | Am | F G | %`. Chords beside a sixteenth note move onto it. */
export function chordsToText(chords: Chords, timeline: Timeline): string {
  const last = chords.at(-1);
  if (!last) {
    return '';
  }
  return Array.from({ length: timeline.bar(last.tick) + 1 }, (_, bar) => {
    const [start, end] = [timeline.barStart(bar), timeline.barStart(bar + 1)];
    const here = chords.filter((c) => c.tick >= start && c.tick < end);
    if (!here.length) {
      return SAME;
    }
    const ways = divisions(timeline.meter(bar).numerator);
    const cell = (tick: number, n: number) => ((tick - start) * n) / (end - start);
    const fits = (n: number) => here.every(({ tick }) => Math.abs(cell(tick, n) - Math.round(cell(tick, n))) < 0.001);
    const parts = ways.find(fits) ?? ways.at(-1)!;
    const cells = Array.from({ length: parts }, (): string => HOLD);
    here.forEach((c) => (cells[Math.min(parts - 1, Math.round(cell(c.tick, parts)))] = c.chord || NONE));
    return cells.join(' ');
  }).join(' | ');
}

/** The German B natural: "H7", "Hm", "G/H" → "B7", "Bm", "G/B". */
const fromGerman = (chord: string) => chord.replace(/^H|(?<=\/)H$/g, 'B');

/**
 * Text as chords from the first bar on: bars between `|`, the chords in one spread evenly. Or a chord sheet, a chord a
 * bar: ChordPro (`[Am]Hello`) or lines of chords over the words. Throws `chords.unknown` for what is no chord.
 */
export function textToChords(text: string, timeline: Timeline): ChordEvent[] {
  const words = (line: string) => line.trim().split(/\s+/).filter(Boolean).map(fromGerman);
  let bars: string[][];
  const inBrackets = [...text.matchAll(/\[([^\]]+)\]/g)].map((m) => fromGerman(m[1]!.trim()));
  if (text.includes('|') || words(text).includes(HOLD)) {
    // a line end is a bar line too
    bars = text.split(/[|\n]/).map(words);
    bars = bars.filter((bar) => bar.length);
  } else if (inBrackets.some(isChord)) {
    bars = inBrackets.filter(isChord).map((chord) => [chord]);
  } else {
    const lines = text.split('\n').map(words);
    const sheet = lines.length > 1;
    bars = lines.filter((line) => !sheet || line.every(isChord)).flatMap((line) => line.map((chord) => [chord]));
    if (sheet && text.trim() && !bars.length) {
      throw new AppError('chords.unknown', 'No chords in the text', { text: text.trim().split(/\s+/)[0]! });
    }
  }
  return tidyChords(
    bars.flatMap((cells, bar) => {
      const [start, end] = [timeline.barStart(bar), timeline.barStart(bar + 1)];
      return cells.flatMap((cell, i) => {
        if (cell === HOLD || cell === SAME) {
          return [];
        }
        const none = cell === NONE || /^N\.?C\.?$/i.test(cell);
        if (!none && !isChord(cell)) {
          throw new AppError('chords.unknown', 'Not a chord', { text: cell });
        }
        return [{ tick: start + Math.round(((end - start) * i) / cells.length), chord: none ? '' : cell }];
      });
    }),
  );
}

/** The chords before `until` again and again up to `end`. */
export function repeatChords(chords: Chords, until: number, end: number): ChordEvent[] {
  const pattern = chords.filter((c) => c.tick < until);
  const start = pattern[0]?.tick;
  if (start === undefined) {
    return [];
  }
  const length = until - start;
  const out: ChordEvent[] = [];
  for (let at = start; at < end; at += length) {
    out.push(...pattern.map((c) => ({ chord: c.chord, tick: c.tick - start + at })).filter((c) => c.tick < end));
  }
  return tidyChords(out);
}
