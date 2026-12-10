import { weekOf } from './challenge';
import { dayOf, type Progress } from './progress';

/** The instrument of a path or curriculum: the plugin that brings it ("learn-piano.treble" → "learn-piano"). */
export const instrumentOf = (id: string): string => id.split('.')[0]!;

const dateOf = (day: string): Date => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d!);
};
const daysBefore = (day: string, count: number): string => {
  const date = dateOf(day);
  date.setDate(date.getDate() - count);
  return dayOf(date);
};

/** Weeks of accuracy shown, this one included – and how long the answers of a day are kept. */
const WEEKS = 8;
const KEPT_DAYS = WEEKS * 7;
/** A skill is called strong or weak after this many exercises in the last weeks: fewer are chance. */
const ENOUGH = 5;

/** How an exercise of a skill (`<curriculum>/<skill>`) went: the share that was right, 0 … 1. Old days are dropped. */
export function recordScore(progress: Progress, skill: string, share: number, day: string): Progress {
  const oldest = daysBefore(day, KEPT_DAYS);
  const kept = Object.fromEntries(Object.entries(progress.skills[skill] ?? {}).filter(([d]) => d >= oldest));
  const was = kept[day] ?? { right: 0, total: 0 };
  return { ...progress, skills: { ...progress.skills, [skill]: { ...kept, [day]: { right: was.right + share, total: was.total + 1 } } } };
}

export interface SkillShare {
  /** `<curriculum>/<skill>` */
  skill: string;
  /** Right at the first try, 0 … 1. */
  share: number;
}

export interface InstrumentOverview {
  /** The last weeks, oldest first, by their Monday; null: nothing practised that counts. */
  weeks: { monday: string; share: number | null }[];
  strongest?: SkillShare;
  weakest?: SkillShare;
}

/** An instrument's accuracy over the last weeks, and its strongest and weakest skill. */
export function overviewOf({ skills }: Pick<Progress, 'skills'>, instrument: string, today: string): InstrumentOverview {
  const mine = Object.entries(skills).filter(([skill]) => instrumentOf(skill) === instrument);
  const monday = weekOf(today);
  const weeks = Array.from({ length: WEEKS }, (_, i) => {
    const start = daysBefore(monday, (WEEKS - 1 - i) * 7);
    const days = mine.flatMap(([, byDay]) => Object.entries(byDay).filter(([day]) => weekOf(day) === start));
    return { monday: start, share: shareOf(days.map(([, score]) => score)) };
  });
  const first = weeks[0]!.monday;
  const ranked = mine
    .map(([skill, byDay]) => ({ skill, scores: Object.entries(byDay).flatMap(([day, score]) => (day >= first ? [score] : [])) }))
    .filter(({ scores }) => scores.reduce((sum, s) => sum + s.total, 0) >= ENOUGH)
    .map(({ skill, scores }): SkillShare => ({ skill, share: shareOf(scores)! }))
    .sort((a, b) => b.share - a.share);
  // one skill alone is neither the strongest nor the weakest
  return ranked.length > 1 ? { weeks, strongest: ranked[0], weakest: ranked.at(-1) } : { weeks };
}

function shareOf(scores: readonly { right: number; total: number }[]): number | null {
  const total = scores.reduce((sum, s) => sum + s.total, 0);
  return total ? scores.reduce((sum, s) => sum + s.right, 0) / total : null;
}
