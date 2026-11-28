/** The daily practice goals to choose from, in minutes. */
export const GOALS = [5, 10, 15, 20] as const;
export type Goal = (typeof GOALS)[number];
export const DEFAULT_GOAL: Goal = 10;

/** The local calendar day, as the learning framework counts it ("2026-11-26"). */
export const dayOf = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export interface DayMinutes {
  day: string;
  date: Date;
  minutes: number;
}

/** The last `count` days up to `today`, oldest first, with the minutes practised (whole minutes, rounded down). */
export function lastDays(seconds: Readonly<Record<string, number>>, today: Date, count = 7): DayMinutes[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i));
    const day = dayOf(date);
    return { day, date, minutes: Math.floor((seconds[day] ?? 0) / 60) };
  });
}
