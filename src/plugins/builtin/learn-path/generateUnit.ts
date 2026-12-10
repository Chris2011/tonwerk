import type { Curriculum } from './curriculum';
import { generateExercise, type Theory } from './generators';
import { seeded } from './random';
import type { Exercise, LearnUnit } from './types';

/** Exercises in a generated unit: a few minutes, like a written one. */
export const UNIT_LENGTH = 8;
/** Tries to avoid the same exercise twice in a row before giving up (a level with very few items). */
const RETRIES = 5;

export interface UnitRequest {
  curriculum: Curriculum;
  skill: string;
  /** Index into the skill's levels. */
  level: number;
  seed: number;
  length?: number;
  /** Items to practise again, weakest first: every third exercise takes the next one the level can give. */
  focus?: readonly string[];
}

/**
 * A unit generated from a curriculum: `length` exercises for one level of one skill, about a third of them on the
 * player's weak items. The same request gives the same unit – its id holds the seed, so it can be played again.
 * Undefined when the skill has no generator yet.
 */
export function generateUnit(
  { curriculum, skill: id, level, seed, length = UNIT_LENGTH, focus = [] }: UnitRequest,
  theory: Theory,
): LearnUnit | undefined {
  const skill = curriculum.skills.find((s) => s.id === id);
  if (!skill?.levels[level]) {
    return undefined;
  }
  const random = seeded(seed);
  const exercises: Exercise[] = [];
  let next = 0;
  for (let i = 0; i < length; i++) {
    // about a third of the unit drills the weak items (exercises 2, 5, 8 …)
    const item = focus.length && i % 3 === 1 ? focus[next++ % focus.length] : undefined;
    let exercise = generateExercise(skill, level, random, theory, curriculum.instrument, item);
    if (!exercise) {
      return undefined;
    }
    for (let t = 0; t < RETRIES && JSON.stringify(exercise) === JSON.stringify(exercises.at(-1)); t++) {
      // another try keeps the weak item: practising it again matters more than variety
      exercise = generateExercise(skill, level, random, theory, curriculum.instrument, item)!;
    }
    exercises.push(exercise);
  }
  // each exercise names its skill, for the overview of how it goes
  const tagged = exercises.map((exercise) => ({ ...exercise, skill: `${curriculum.id}/${skill.id}` }));
  return { id: `gen-${skill.id}-${level}-${seed}`, title: skill.title, exercises: tagged };
}
