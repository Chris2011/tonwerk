import { chordTonesOf, type Note, type ServiceMap, type Timeline } from '@/plugin-api';
import type { SongKey } from './harmony';

/** How much simpler: fewer quick notes and thinner chords, or hardly more than a note a beat. */
export const LEVELS = ['easier', 'easiest'] as const;
export type Level = (typeof LEVELS)[number];
/** Notes at the same time that are left: with two the tune and the bass. */
const MOST: Record<Level, number> = { easier: 3, easiest: 2 };
/** Notes this close together were meant as one chord (ticks). */
const TOGETHER = 60;

/** The steps notes stand on: half a beat or a beat; in 6/8 and the like an eighth, or the dotted quarter that is felt. */
function gridOf(timeline: Timeline, level: Level, ppq: number) {
  return (tick: number, round = Math.round): number => {
    const bar = timeline.bar(tick);
    const { numerator, denominator } = timeline.meter(bar);
    const beat = (ppq * 4) / denominator;
    const compound = denominator >= 8 && numerator % 3 === 0;
    const unit = compound ? (level === 'easier' ? beat : beat * 3) : level === 'easier' ? beat / 2 : beat;
    const start = timeline.barStart(bar);
    return Math.min(start + round((tick - start) / unit) * unit, timeline.barStart(bar + 1));
  };
}

/**
 * The notes of a part (ticks of the song), made easier: each moves to the nearest step, and where several meet on one the
 * one that was played on it stays. Chords keep their highest and lowest notes. A note with a syllable (`sung`) stays
 * where it is, or its word would be left without one.
 */
export function thinNotes<N extends Note>(
  notes: readonly N[],
  level: Level,
  { timeline, ppq, sung }: { timeline: Timeline; ppq: number; sung: ReadonlySet<number> },
): N[] {
  const snap = gridOf(timeline, level, ppq);
  const steps = new Map<number, N[]>();
  for (const note of notes) {
    const near = snap(note.tick);
    // onto a later step only when it still sounds there
    const step = near > note.tick && note.tick + note.durationTicks <= near ? snap(note.tick, Math.floor) : near;
    const at = sung.has(note.tick) ? note.tick : step;
    steps.set(at, [...(steps.get(at) ?? []), note]);
  }
  const kept = [...steps]
    .sort(([a], [b]) => a - b)
    .map(([at, here]) => {
      const [first] = [...here].sort(
        (a, b) => Math.abs(a.tick - at) - Math.abs(b.tick - at) || b.durationTicks - a.durationTicks || a.tick - b.tick,
      );
      const pitches = new Map(here.filter((n) => Math.abs(n.tick - first!.tick) <= TOGETHER).map((n) => [n.pitch, n]));
      const chord = [...pitches.values()].sort((a, b) => b.pitch - a.pitch);
      return { at, from: first!.tick, chord: chord.length > MOST[level] ? [...chord.slice(0, MOST[level] - 1), chord.at(-1)!] : chord };
    });
  return kept.flatMap(({ at, chord }, i) =>
    chord.map((note) => {
      const end = note.tick + note.durationTicks;
      const next = kept[i + 1];
      // at least to the next step: what came in between is gone
      const until = sung.has(note.tick) ? end : Math.max(snap(end), nextStep(snap, at));
      const again = kept.slice(i + 1).find((k) => k.chord.some((n) => n.pitch === note.pitch))?.at ?? Infinity;
      // a note that was held on below others still is
      const held = next && end > next.from + TOGETHER;
      return { ...note, tick: at, durationTicks: Math.min(until, again, held ? Infinity : (next?.at ?? Infinity)) - at };
    }),
  );
}
/** The first step after a tick. */
function nextStep(snap: (tick: number) => number, at: number): number {
  let tick = at;
  while (snap(tick) <= at) {
    tick += TOGETHER;
  }
  return snap(tick);
}

type Chords = readonly { readonly tick: number; readonly chord: string }[];
/** Plain triads; much simpler: one a bar, the one that lasts longest in it. */
export function simplerChords(chords: Chords, level: Level, timeline: Timeline, theory: Pick<ServiceMap['theory'], 'simplifyChord'>) {
  const plain = chords.map(({ tick, chord }) => ({ tick, chord: theory.simplifyChord(chord) }));
  if (level === 'easier' || !plain.length) {
    return plain;
  }
  return Array.from({ length: timeline.bar(plain.at(-1)!.tick) + 1 }, (_, bar) => {
    const [start, end] = [timeline.barStart(bar), timeline.barStart(bar + 1)];
    const lasts = new Map<string, number>();
    plain.forEach(({ tick, chord }, i) => {
      const length = Math.min(end, plain[i + 1]?.tick ?? Infinity) - Math.max(start, tick);
      if (length > 0) {
        lasts.set(chord, (lasts.get(chord) ?? 0) + length);
      }
    });
    return { tick: start, chord: [...lasts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '' };
  });
}

/** Chords a guitar plays with open strings; on the keys they have few black ones. */
const OPEN = new Set(['C', 'D', 'E', 'G', 'A', 'Am', 'Dm', 'Em']);
const BLACK = new Set([1, 3, 6, 8, 10]);
/** Another key is worth it only when it is this much easier (0 … 1.5). */
const WORTH = 0.2;
const SHIFTS = [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, 6];

/** By how many semitones the song moves to be easiest to play: few black keys, open chords. 0 where it is easy enough. */
export function easiestShift(
  notes: readonly Pick<Note, 'pitch' | 'durationTicks'>[],
  chords: readonly { chord: string; lasts: number }[],
  theory: Pick<ServiceMap['theory'], 'simplifyChord' | 'transposeChord'>,
  /** Whether every instrument still has all its notes. */
  fits: (shift: number) => boolean,
): number {
  const share = <T>(all: readonly T[], length: (one: T) => number, hard: (one: T) => boolean) => {
    const sum = (some: readonly T[]) => some.reduce((total, one) => total + length(one), 0);
    return sum(all.filter(hard)) / (sum(all) || 1);
  };
  const real = chords.filter((c) => chordTonesOf(c.chord));
  const hard = (shift: number) =>
    share(
      notes,
      (n) => n.durationTicks,
      (n) => BLACK.has((n.pitch + shift + 12) % 12),
    ) +
    share(
      real,
      (c) => c.lasts,
      (c) => !OPEN.has(theory.simplifyChord(theory.transposeChord(c.chord, shift, 'sharp'))),
    ) /
      2;
  const best = SHIFTS.filter(fits).reduce((a, b) => (hard(b) < hard(a) - 0.01 ? b : a), 0);
  return hard(0) - hard(best) >= WORTH ? best : 0;
}

/** Whether a key is written with ♭. */
export const isFlat = ({ tonic, mode }: SongKey) => [1, 3, 5, 8, 10].includes((mode === 'minor' ? tonic + 3 : tonic) % 12);
