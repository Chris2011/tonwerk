import type { Curriculum } from './curriculum';
import { generateExercise, type Theory } from './generators';
import { generateUnit } from './generateUnit';
import { seeded } from './random';
import { isMelody, skillPathsOf, songOf, type SkillPath, type SkillStep } from './skillPaths';
import type { Exercise, LearnUnit } from './types';

/** How many exercises each part of the daily workout has; what the weak spots do not use goes to the new ones. */
const WARM_UP = 2;
const NEW = 3;
const WEAK = 2;

export interface WorkoutRequest {
  curriculum: Curriculum;
  /** The day, "2026-12-09": the same one gives the same choice of paths, exercises and song. */
  day: string;
  isDone: (path: string, step: string) => boolean;
  /** Items to practise again, weakest first. */
  weak: readonly string[];
}

type Place = { path: SkillPath; step: SkillStep };

/** Days since 1970, so the path of the day moves on every day. */
const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/**
 * The daily workout (MASTERPLAN 7.5c): a warm-up from a level already passed, new exercises from the next level of
 * today's skill path – another one each day –, the weak notes, and a little song. Undefined without skill paths.
 */
export function makeWorkout({ curriculum, day, isDone, weak }: WorkoutRequest, theory: Theory): LearnUnit | undefined {
  const paths = skillPathsOf(curriculum).filter((path) => path.units.length);
  if (!paths.length) {
    return undefined;
  }
  const seed = dayNumber(day) * 7919;
  const random = seeded(seed);
  const places: Place[] = paths.flatMap((path) => path.units.map((step) => ({ path, step })));
  const passed = places.filter(({ path, step }) => isDone(path.id, step.id));
  // the next level of every path not finished yet; all finished: the last ones stay in practice
  const next = paths.flatMap((path): Place[] => {
    const step = path.units.find((u) => !isDone(path.id, u.id));
    return step ? [{ path, step }] : [];
  });
  const ahead = next.length ? next : paths.map((path) => ({ path, step: path.units.at(-1)! }));
  const today = ahead[dayNumber(day) % ahead.length]!;
  const warm = passed.length ? random.pick(passed) : { path: paths[0]!, step: paths[0]!.units[0]! };

  const exercises = ({ path, step }: Place, count: number, n: number): Exercise[] =>
    generateUnit(
      // a melody is an exercise as long as several
      { curriculum: path.curriculum, skill: step.skill, level: step.level, seed: seed + n, length: isMelody(path, step) ? 1 : count },
      theory,
    )?.exercises ?? [];

  // the weak items that are notes this instrument reads or plays
  const skills = curriculum.skills.filter((s) => s.kind === 'read-notes' || s.kind === 'play-notes');
  const weakOnes = weak
    .flatMap((item) => {
      const found = skills
        .flatMap((skill) =>
          skill.levels.flatMap((_, level) => {
            const exercise = generateExercise(skill, level, random, theory, curriculum.instrument, item);
            return exercise ? [{ ...exercise, skill: `${curriculum.id}/${skill.id}` }] : [];
          }),
        )
        .find((exercise) => (exercise as Exercise).note === item);
      return found ? [found] : [];
    })
    .slice(0, WEAK);

  // a song within reach: of a level passed or next – else the first there is
  const songs = places.filter(({ step }) => step.song);
  const reach = songs.filter((s) => [...passed, ...ahead].some((p) => p.path.id === s.path.id && p.step.id === s.step.id));
  const place = reach.length ? random.pick(reach) : songs[0];
  const song = place && songOf(place.path, place.step, seed, theory);

  const part = (name: string, list: Exercise[]) => list.map((exercise) => ({ ...exercise, part: `learn-path.workout.parts.${name}` }));
  return {
    id: `workout-${curriculum.id}-${day}`,
    title: 'learn-path.workout.title',
    exercises: [
      ...part('warmUp', exercises(warm, WARM_UP, 1)),
      ...part('new', exercises(today, NEW + WEAK - weakOnes.length, 2)),
      ...part('weak', weakOnes),
      ...part('song', song ? [song] : []),
    ],
  };
}
