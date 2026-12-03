import type { Outcome } from './match';
import type { Target } from './targets';

/** Points for a hit; a streak multiplies them (×2 from 10 in a row, ×3 from 20, ×4 from 30). */
const POINTS = { perfect: 100, good: 50 } as const;
const STREAK_STEP = 10;
const MAX_MULTIPLIER = 4;
/** Accuracy a section needs for one, two, three stars. */
const STARS = [0.6, 0.8, 0.95];

export interface SectionRating {
  /** Section id, or undefined for a song without sections (the whole song). */
  section?: string;
  accuracy: number;
  /** 0 … 3 */
  stars: number;
}

export interface RunSummary {
  points: number;
  /** Hits / targets, 0 … 1. */
  accuracy: number;
  hits: number;
  perfect: number;
  wrong: number;
  missed: number;
  longestStreak: number;
  sections: SectionRating[];
  /** Bars with mistakes, most first (ties: earlier bar first) – for "practise these bars". */
  worstBars: { bar: number; mistakes: number }[];
  /** How early (< 0) or late (> 0) each hit was, ms, in song order – for the timing chart. */
  offsets: number[];
}

const starsOf = (accuracy: number) => STARS.filter((needed) => accuracy >= needed).length;

/** Everything shown after a run, worked out from the outcomes alone (ADR-005: results are data). */
export function summarize(targets: readonly Target[], outcomes: readonly Outcome[]): RunSummary {
  const byTarget = new Map(outcomes.map((o) => [o.target, o]));
  let points = 0;
  let streak = 0;
  let longestStreak = 0;
  const offsets: number[] = [];
  const mistakes = new Map<number, number>();
  const sections = new Map<string | undefined, { hits: number; total: number }>();
  for (const target of targets) {
    const outcome = byTarget.get(target.id);
    const section = sections.get(target.section) ?? { hits: 0, total: 0 };
    section.total++;
    sections.set(target.section, section);
    if (outcome?.result === 'hit') {
      streak++;
      longestStreak = Math.max(longestStreak, streak);
      const multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor((streak - 1) / STREAK_STEP));
      points += (outcome.perfect ? POINTS.perfect : POINTS.good) * multiplier;
      offsets.push(outcome.offset);
      section.hits++;
    } else {
      streak = 0;
      mistakes.set(target.bar, (mistakes.get(target.bar) ?? 0) + 1);
    }
  }
  const count = (result: Outcome['result']) => outcomes.filter((o) => o.result === result).length;
  const hits = count('hit');
  return {
    points,
    accuracy: targets.length ? hits / targets.length : 0,
    hits,
    perfect: outcomes.filter((o) => o.result === 'hit' && o.perfect).length,
    wrong: count('wrong'),
    missed: targets.length - hits - count('wrong'),
    longestStreak,
    sections: [...sections].map(([section, { hits: h, total }]) => ({ section, accuracy: h / total, stars: starsOf(h / total) })),
    worstBars: [...mistakes].map(([bar, n]) => ({ bar, mistakes: n })).sort((a, b) => b.mistakes - a.mistakes || a.bar - b.bar),
    offsets,
  };
}
