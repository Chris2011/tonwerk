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
}

/**
 * A unit generated from a curriculum: `length` exercises for one level of one skill. The same request gives the same
 * unit – its id holds the seed, so it can be played again. Undefined when the skill has no generator yet.
 */
export function generateUnit(
  { curriculum, skill: id, level, seed, length = UNIT_LENGTH }: UnitRequest,
  theory: Theory,
): LearnUnit | undefined {
  const skill = curriculum.skills.find((s) => s.id === id);
  if (!skill?.levels[level]) {
    return undefined;
  }
  const random = seeded(seed);
  const exercises: Exercise[] = [];
  for (let i = 0; i < length; i++) {
    let exercise = generateExercise(skill, level, random, theory, curriculum.instrument);
    if (!exercise) {
      return undefined;
    }
    for (let t = 0; t < RETRIES && JSON.stringify(exercise) === JSON.stringify(exercises.at(-1)); t++) {
      exercise = generateExercise(skill, level, random, theory, curriculum.instrument)!;
    }
    exercises.push(exercise);
  }
  return { id: `gen-${skill.id}-${level}-${seed}`, title: skill.title, exercises };
}
