import type { Curriculum } from './curriculum';
import { generateExercise, type Theory } from './generators';
import { dayOf } from './progress';
import { seeded } from './random';

/** The best points of each week's challenge, as `<week>/<curriculum>` – a week is named by its Monday. */
export type Challenges = Record<string, number>;

/** The score to beat for who has none yet: about every other note of the song, hit in time. */
export const FIRST_GOAL = 1500;
/** Every challenge song is this long (bars of four notes), so the points of different weeks compare. */
const BARS = 8;

/** The Monday of a day's week: "2026-12-10" → "2026-12-07". */
export function weekOf(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y!, m! - 1, d!);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return dayOf(date);
}

export const challengeKey = (week: string, curriculum: string): string => `${week}/${curriculum}`;

/** The score to beat: the best of the last week played before this one. */
export function scoreToBeat(challenges: Challenges, week: string, curriculum: string): number {
  const last = Object.keys(challenges)
    .filter((key) => key.endsWith(`/${curriculum}`) && key < challengeKey(week, curriculum) && challenges[key]! > 0)
    .sort()
    .at(-1);
  return last ? challenges[last]! : FIRST_GOAL;
}

/** The song of the week, as note names: the same one all week. */
export function challengeSong(curriculum: Curriculum, week: string, theory: Theory): string[] {
  const level = { ...curriculum.challenge!, bars: BARS };
  const song = generateExercise(
    { id: 'challenge', title: '', kind: 'sight-reading', levels: [{ stage: 'beginner', ...level }] },
    0,
    seeded(Math.round(Date.parse(`${week}T00:00:00Z`) / 86_400_000)),
    theory,
    curriculum.instrument,
  )!;
  return song.notes as string[];
}
