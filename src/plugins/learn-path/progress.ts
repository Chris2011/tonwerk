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
  /** Seconds practised per local day ("2026-11-26"). */
  seconds: Record<string, number>;
}

export const NO_PROGRESS: Progress = { xp: 0, streak: { days: 0, last: null }, done: [], items: {}, seconds: {} };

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

/** Time spent practising on a day. */
export const practise = (progress: Progress, day: string, seconds: number): Progress => ({
  ...progress,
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

/** A unit played to the end today: points, the unit marked done, the streak kept or begun. */
export function finishUnit(progress: Progress, key: string, exercises: number, today: string): Progress {
  const { days, last } = progress.streak;
  const STREAKS = { same: days, next: days + 1, broken: 1 } as const;
  const streak = STREAKS[streakKind(last, today)];
  return {
    ...progress,
    xp: progress.xp + exercises * XP_PER_EXERCISE,
    streak: { days: streak, last: today },
    done: progress.done.includes(key) ? progress.done : [...progress.done, key],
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
