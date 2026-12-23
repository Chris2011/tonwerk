/**
 * Learning progress, kept on the device: experience points, the daily streak, finished units and how each
 * item (a note, a chord …) went, so the weakest come back. Pure functions on plain data – the plugin stores it.
 */
export interface Progress {
  xp: number;
  streak: { days: number; last: string | null };
  /** Finished units as `<path>/<unit>`. */
  done: string[];
  items: Record<string, { right: number; wrong: number }>;
  /** The path of the unit finished last, and when (ISO date); missing in progress kept before this was. */
  last?: { path: string; at: string };
  /** Seconds practised per local day ("2026-11-26"). */
  seconds: Record<string, number>;
  /** The training of each skill, as `<curriculum>/<skill>`: the level reached and the units played. */
  training: Record<string, { level: number; units: number }>;
  /** The day of the last daily workout done. */
  workout: string | null;
  /** The best points of the weekly challenges (`challenge.ts`). */
  challenges: Record<string, number>;
  /** How the exercises of each skill (`<curriculum>/<skill>`) went, per day (`overview.ts`). */
  skills: Record<string, Record<string, { right: number; total: number }>>;
  /** Seconds practised per instrument (the id of the plugin that teaches it). */
  instruments: Record<string, number>;
}

export const NO_PROGRESS: Progress = {
  xp: 0,
  streak: { days: 0, last: null },
  done: [],
  items: {},
  seconds: {},
  training: {},
  workout: null,
  challenges: {},
  skills: {},
  instruments: {},
};

/** A share of first tries right from which a level goes up, and below which it goes back. */
export const LEVEL_UP = 0.9;
export const LEVEL_DOWN = 0.6;

/** The level after a training unit: up from 90 % right, back below 60 %, within the skill's levels. */
export function nextLevel(level: number, score: number, levels: number): number {
  if (score >= LEVEL_UP) {
    return Math.min(level + 1, levels - 1);
  }
  return score < LEVEL_DOWN ? Math.max(level - 1, 0) : level;
}

/** Points for each finished exercise. */
export const XP_PER_EXERCISE = 10;

/** The local calendar day, e.g. "2026-11-26": a streak counts days where the player lives. */
export const dayOf = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const dayBefore = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y!, m! - 1, d! - 1));
};

export const unitKey = (path: string, unit: string): string => `${path}/${unit}`;

/** Time spent practising on a day, on an instrument if it is known. */
export const practise = (progress: Progress, day: string, seconds: number, instrument?: string): Progress => ({
  ...progress,
  ...(instrument ? { instruments: { ...progress.instruments, [instrument]: (progress.instruments[instrument] ?? 0) + seconds } } : {}),
  seconds: { ...progress.seconds, [day]: (progress.seconds[day] ?? 0) + seconds },
});

/** One try at an item. */
export function recordAnswer(progress: Progress, item: string, correct: boolean): Progress {
  const was = progress.items[item] ?? { right: 0, wrong: 0 };
  const now = correct ? { ...was, right: was.right + 1 } : { ...was, wrong: was.wrong + 1 };
  return { ...progress, items: { ...progress.items, [item]: now } };
}

/** Practised already today, yesterday (the streak goes on) or longer ago (it starts again). */
function streakKind(last: string | null, today: string): 'same' | 'next' | 'broken' {
  if (last === today) {
    return 'same';
  }
  return last === dayBefore(today) ? 'next' : 'broken';
}

/** Points for a unit played to the end today, and the streak kept or begun. */
export function credit(progress: Progress, exercises: number, today: string): Progress {
  const { days, last } = progress.streak;
  const STREAKS = { same: days, next: days + 1, broken: 1 } as const;
  return { ...progress, xp: progress.xp + exercises * XP_PER_EXERCISE, streak: { days: STREAKS[streakKind(last, today)], last: today } };
}

/** A unit played to the end today: points, the unit marked done, the streak kept or begun. */
export function finishUnit(progress: Progress, key: string, exercises: number, today: string): Progress {
  const credited = credit(progress, exercises, today);
  return { ...credited, done: progress.done.includes(key) ? progress.done : [...progress.done, key] };
}

/**
 * A generated training unit played to the end: points and streak like any unit, one more unit for the skill, and
 * its level moved by the share of first tries that were right. Training units are endless: none is marked done.
 */
export function finishTraining(
  progress: Progress,
  skill: string,
  score: number,
  levels: number,
  exercises: number,
  today: string,
): Progress {
  const was = progress.training[skill] ?? { level: 0, units: 0 };
  const credited = credit(progress, exercises, today);
  return {
    ...credited,
    training: { ...progress.training, [skill]: { level: nextLevel(was.level, score, levels), units: was.units + 1 } },
  };
}

/** The streak as it stands today: gone when the last practice was before yesterday. */
export const streakToday = (progress: Progress, today: string): number =>
  streakKind(progress.streak.last, today) === 'broken' ? 0 : progress.streak.days;

/** Items with mistakes, the worst share of wrong answers first – to practise again. */
export function weakest(progress: Progress, count: number): string[] {
  return Object.entries(progress.items)
    .filter(([, s]) => s.wrong > 0)
    .sort(([, a], [, b]) => b.wrong / (b.right + b.wrong) - a.wrong / (a.right + a.wrong))
    .slice(0, count)
    .map(([item]) => item);
}
