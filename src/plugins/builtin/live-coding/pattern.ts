import { chordTonesOf, PPQ, typedDrum, typedNote } from '@/plugin-api';

/** A bar (4/4): a line of steps fills it. */
export const BAR = 4 * PPQ;
/** More in one bar is a slip of the keys, not music – and too much to play. */
const MOST = 256;
const DEEPEST = 12;

/** Something that sounds in a bar: `at` and `length` as parts of it (0 … 1). */
export interface Hit {
  at: number;
  length: number;
  pitch: number;
  velocity: number;
}
/** What sounds in each bar, counted from 0. */
export type Pattern = (bar: number) => Hit[];

/** What is wrong with a line: a text and what it is about. */
export class PatternError extends Error {
  constructor(
    readonly text: string,
    readonly params: Record<string, unknown> = {},
  ) {
    super(text);
  }
}

type Step =
  | { kind: 'rest' }
  | { kind: 'sound'; pitches: number[] }
  /** One after the other, each as long as its weight. */
  | { kind: 'row'; steps: { step: Step; weight: number }[] }
  /** Another one each time round. */
  | { kind: 'turn'; steps: Step[] }
  | { kind: 'together'; steps: Step[] }
  | { kind: 'times'; step: Step; times: number }
  /** So many hits spread as evenly as they go over so many places. */
  | { kind: 'spread'; step: Step; hits: number; places: number };

export interface Reading {
  drums: boolean;
  /** Semitones a written note goes up, so that a plain `c` is in the middle of the instrument. */
  shift: number;
  /** A chord is only its lowest note. */
  single: boolean;
}

const TOKEN = /"[^"]*"?|\(\s*\d+\s*,\s*\d+\s*\)|\*\d*|[[\]<>()|]|[^\s[\]<>()|"*]+/g;

function soundOf(word: string, { drums, shift, single }: Reading): number[] {
  if (word.startsWith('"')) {
    const chord = chordTonesOf(word.replaceAll('"', '').trim());
    if (!chord || drums) {
      throw new PatternError(drums ? 'notDrum' : 'chord', { word });
    }
    const { root, bass, tones } = chord;
    return single ? [36 + bass] : [...(bass === root ? [] : [36 + bass]), ...tones.map((tone) => 48 + root + ((tone - root + 12) % 12))];
  }
  const drum = typedDrum(word);
  const note = typedNote(word);
  const found = drums ? drum : note;
  if (found?.rest !== '') {
    const other = (drums ? note : drum)?.rest === '';
    throw new PatternError(other ? (drums ? 'notDrum' : 'notNote') : !drums && /^h[',]*$/i.test(word) ? 'h' : 'unknown', { word });
  }
  const pitch = found.pitch + (drums ? 0 : shift);
  if (pitch < 0 || pitch > 127) {
    throw new PatternError('range', { word });
  }
  return [pitch];
}

function readSteps(text: string, reading: Reading): Step {
  const tokens = text.match(TOKEN) ?? [];
  let next = 0;
  let depth = 0;

  /** The steps up to `end`, by bars (`|`). */
  function bars(end: string | undefined): { step: Step; weight: number }[][] {
    if (++depth > DEEPEST) {
      throw new PatternError('tooMany');
    }
    const all: { step: Step; weight: number }[][] = [[]];
    for (;;) {
      const token = tokens[next++];
      const row = all.at(-1)!;
      const last = row.at(-1);
      if (token === end) {
        depth--;
        return all;
      }
      if (token === undefined || /^[\])>]$/.test(token)) {
        throw new PatternError('bracket', { word: token ?? end });
      }
      if (token === '|') {
        if (end) {
          throw new PatternError('bracket', { word: end });
        }
        all.push([]);
      } else if (token === '_') {
        if (last) {
          last.weight++;
        } else {
          row.push({ step: { kind: 'rest' }, weight: 1 });
        }
      } else if (token.startsWith('*') || /^\(\s*\d/.test(token)) {
        const [first = 0, places = 0] = (token.match(/\d+/g) ?? []).map(Number);
        if (!last) {
          throw new PatternError('nothing', { word: token });
        }
        if (first < 1 || first > 16 || (!token.startsWith('*') && (places < first || places > 32))) {
          throw new PatternError('number', { word: token });
        }
        last.step = token.startsWith('*')
          ? { kind: 'times', step: last.step, times: first }
          : { kind: 'spread', step: last.step, hits: first, places };
      } else {
        row.push({ step: one(token), weight: 1 });
      }
    }
  }
  function one(token: string): Step {
    if (token === '[') {
      return { kind: 'row', steps: bars(']')[0]! };
    }
    if (token === '<' || token === '(') {
      const steps = bars(token === '<' ? '>' : ')')[0]!.map(({ step }) => step);
      return { kind: token === '<' ? 'turn' : 'together', steps };
    }
    return /^r$/i.test(token) ? { kind: 'rest' } : { kind: 'sound', pitches: soundOf(token, reading) };
  }

  const all = bars(undefined).map((steps): Step => ({ kind: 'row', steps }));
  // a bar line at the front or the end of a line opens no bar of its own
  const empty = (step: Step | undefined) => step?.kind === 'row' && !step.steps.length;
  const kept = all.filter((step, i) => !((i === 0 || i === all.length - 1) && empty(step)));
  return { kind: 'turn', steps: kept };
}

/** How much may sound in one bar at most. */
function sizeOf(step: Step): number {
  switch (step.kind) {
    case 'rest':
      return 0;
    case 'sound':
      return step.pitches.length;
    case 'row':
      return step.steps.reduce((sum, s) => sum + sizeOf(s.step), 0);
    case 'together':
      return step.steps.reduce((sum, s) => sum + sizeOf(s), 0);
    case 'turn':
      return Math.max(0, ...step.steps.map(sizeOf));
    case 'times':
      return step.times * sizeOf(step.step);
    case 'spread':
      return step.hits * sizeOf(step.step);
  }
}

const VELOCITY = 92;
/** `round`: how often this step was there before. */
function lay(step: Step, round: number, at: number, length: number, into: Hit[]): void {
  switch (step.kind) {
    case 'rest':
      return;
    case 'sound':
      into.push(...step.pitches.map((pitch) => ({ at, length, pitch, velocity: VELOCITY })));
      return;
    case 'row': {
      const all = step.steps.reduce((sum, s) => sum + s.weight, 0);
      let before = 0;
      for (const { step: child, weight } of step.steps) {
        lay(child, round, at + (before / all) * length, (weight / all) * length, into);
        before += weight;
      }
      return;
    }
    case 'together':
      step.steps.forEach((child) => lay(child, round, at, length, into));
      return;
    case 'turn':
      if (step.steps.length) {
        const n = step.steps.length;
        lay(step.steps[round % n]!, Math.floor(round / n), at, length, into);
      }
      return;
    case 'times':
      for (let i = 0; i < step.times; i++) {
        lay(step.step, round * step.times + i, at + (i / step.times) * length, length / step.times, into);
      }
      return;
    case 'spread': {
      const { hits, places } = step;
      for (let i = 0; i < hits; i++) {
        lay(step.step, round * hits + i, at + (Math.ceil((i * places) / hits) / places) * length, length / places, into);
      }
    }
  }
}

// ends of bars that thirds and fifths do not hit exactly
const TINY = 1e-6;
const moved =
  (pattern: Pattern, by: number): Pattern =>
  (bar) =>
    pattern(bar)
      .map((h) => ({ ...h, pitch: h.pitch + by }))
      .filter((h) => h.pitch >= 0 && h.pitch <= 127);

/** What a pattern can be told behind its steps: `.fast 2`. The number is between these two; none takes none. */
const CHANGES: Record<string, { range?: [number, number]; change(pattern: Pattern, n: number): Pattern }> = {
  fast: {
    range: [1, 16],
    change: (pattern, n) => (bar) =>
      Array.from({ length: n }, (_, i) => pattern(bar * n + i).map((h) => ({ ...h, at: (h.at + i) / n, length: h.length / n }))).flat(),
  },
  slow: {
    range: [1, 16],
    change: (pattern, n) => (bar) =>
      pattern(Math.floor(bar / n))
        .map((h) => ({ ...h, at: h.at * n - (bar % n), length: h.length * n }))
        .filter((h) => h.at > -TINY && h.at < 1 - TINY),
  },
  reverse: {
    change: (pattern) => (bar) => pattern(bar).map((h) => ({ ...h, at: Math.max(0, 1 - h.at - h.length) })),
  },
  up: { range: [0, 48], change: (pattern, n) => moved(pattern, n) },
  down: { range: [0, 48], change: (pattern, n) => moved(pattern, -n) },
  volume: {
    range: [1, 100],
    change: (pattern, n) => (bar) => pattern(bar).map((h) => ({ ...h, velocity: Math.round((n / 100) * 127) })),
  },
};
export const CHANGE_NAMES = [...Object.keys(CHANGES), 'every'];
function numberOf(name: string, word: string | undefined, [least, most]: [number, number]): number {
  const n = Number(word);
  if (!word || !Number.isInteger(n) || n < least || n > most) {
    throw new PatternError('changeNumber', { name, least, most });
  }
  return n;
}
/** Reads `fast 2` or `every 4 reverse`; gives back how many times as much it makes sound, too. */
function readChange(words: string[], reading: Reading): { change(pattern: Pattern): Pattern; more: number } {
  const [name = '', word, ...rest] = words;
  if (name === 'every') {
    const n = numberOf(name, word, [2, 64]);
    const inner = readChange(rest, reading);
    return {
      more: inner.more,
      change: (p) =>
        (
          (q) => (bar) =>
            bar % n === n - 1 ? q(bar) : p(bar)
        )(inner.change(p)),
    };
  }
  const found = Object.hasOwn(CHANGES, name) ? CHANGES[name]! : undefined;
  if (!found) {
    throw new PatternError('change', { word: name, names: CHANGE_NAMES.join(', ') });
  }
  if (reading.drums && (name === 'up' || name === 'down')) {
    throw new PatternError('notForDrums', { name });
  }
  const n = found.range ? numberOf(name, word, found.range) : 0;
  const over = found.range ? rest[0] : word;
  if (over) {
    throw new PatternError('change', { word: over, names: CHANGE_NAMES.join(', ') });
  }
  return { more: name === 'fast' ? n : 1, change: (p) => found.change(p, n) };
}

/** Reads the steps of a line and what follows them: `kick [hihat hihat] snare .every 4 reverse`. */
export function readPattern(text: string, reading: Reading): Pattern {
  const dot = text.search(/(?:^|\s)\.(?!\d)/);
  const steps = readSteps(dot < 0 ? text : text.slice(0, dot), reading);
  let size = sizeOf(steps);
  let pattern: Pattern = (bar) => {
    const hits: Hit[] = [];
    lay(steps, bar, 0, 1, hits);
    return hits;
  };
  for (const part of dot < 0 ? [] : text.slice(dot).trim().slice(1).split(/\s\./)) {
    const { change, more } = readChange(part.trim().toLowerCase().split(/\s+/), reading);
    pattern = change(pattern);
    size *= more;
  }
  if (size > MOST) {
    throw new PatternError('tooMany');
  }
  return pattern;
}
