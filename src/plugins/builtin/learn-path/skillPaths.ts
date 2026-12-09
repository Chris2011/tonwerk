import type { Curriculum, SightReadingLevel, Stage } from './curriculum';
import { generateExercise, type Theory } from './generators';
import { generateUnit, UNIT_LENGTH } from './generateUnit';
import { seeded } from './random';
import type { Exercise, LearnUnit } from './types';

/** A level of a skill path: a skill's level to practise, with a check that opens the next one. */
export interface SkillStep {
  /** Unique within its path: `fretboard-1`. */
  id: string;
  title: string;
  skill: string;
  /** Index into the skill's levels. */
  level: number;
  stage: Stage;
  song?: SightReadingLevel;
}

/** A skill path as the pages use it – like a written path, its levels as units. */
export interface SkillPath {
  /** `<curriculum>.<path>`. */
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  curriculum: Curriculum;
  units: SkillStep[];
}

/** The skill paths of a curriculum; a step whose skill or level does not exist is left out. */
export const skillPathsOf = (curriculum: Curriculum): SkillPath[] =>
  (curriculum.paths ?? []).map(({ id, title, icon, steps }) => ({
    id: `${curriculum.id}.${id}`,
    title,
    subtitle: curriculum.title,
    icon,
    curriculum,
    units: steps.flatMap(({ skill: skillId, level, song }) => {
      const skill = curriculum.skills.find((s) => s.id === skillId);
      const stage = skill?.levels[level]?.stage;
      return skill && stage ? [{ id: `${skillId}-${level + 1}`, title: skill.title, skill: skillId, level, stage, song }] : [];
    }),
  }));

/** Skills whose every exercise is a whole melody: a few are enough. */
const MELODIES = new Set(['scales', 'sight-reading']);
const MELODY_COUNT = 3;
/** Exercises of a check: nine of ten right pass it (`LEVEL_UP`). */
const CHECK_LENGTH = 10;

/** Whether each exercise of this level is a whole melody. */
export const isMelody = (path: SkillPath, step: SkillStep): boolean =>
  MELODIES.has(path.curriculum.skills.find((s) => s.id === step.skill)!.kind);

/** Exercises of a level's check or practice. */
export function lengthOf(path: SkillPath, step: SkillStep, check: boolean): number {
  if (isMelody(path, step)) {
    return MELODY_COUNT;
  }
  return check ? CHECK_LENGTH : UNIT_LENGTH;
}

/** The check of a level: its exercises only, no help from the weak items. */
export const checkUnit = (path: SkillPath, step: SkillStep, seed: number, theory: Theory): LearnUnit | undefined =>
  generateUnit({ curriculum: path.curriculum, skill: step.skill, level: step.level, seed, length: lengthOf(path, step, true) }, theory);

/** A level's little song, made from what its path says; undefined for a level without one. */
export function songOf({ curriculum }: SkillPath, step: SkillStep, seed: number, theory: Theory): Exercise | undefined {
  if (!step.song) {
    return undefined;
  }
  const melody = generateExercise(
    { id: 'song', title: step.title, kind: 'sight-reading', levels: [{ stage: step.stage, ...step.song }] },
    0,
    seeded(seed),
    theory,
    curriculum.instrument,
  )!;
  return { ...melody, title: 'learn-path.skills.song' };
}

/** A round of practice: exercises, some on the weak items, and the level's little song – a new one each round. */
export function practiceUnit(
  path: SkillPath,
  step: SkillStep,
  seed: number,
  focus: readonly string[],
  theory: Theory,
): LearnUnit | undefined {
  const unit = generateUnit(
    { curriculum: path.curriculum, skill: step.skill, level: step.level, seed, length: lengthOf(path, step, false), focus },
    theory,
  );
  const song = songOf(path, step, seed, theory);
  return unit && song ? { ...unit, exercises: [...unit.exercises, song] } : unit;
}
