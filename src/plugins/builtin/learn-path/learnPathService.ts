import { shallowReactive } from 'vue';
import type { Disposable, ProvideOptions } from '@/plugin-api';
import type { Curriculum } from './curriculum';
import type { Learner } from './learner';
import { skillPathsOf } from './skillPaths';
import type { ExerciseType, LearnPath } from './types';

/** How far the player is, for overviews (the `progress` plugin). Read it inside `computed`: it is reactive. */
export interface LearnStats {
  xp: number;
  /** Days in a row, as of today. */
  streak: number;
  /** Seconds practised per local day ("2026-11-26"). */
  seconds: Readonly<Record<string, number>>;
  /** The daily workout (at `/learn-path/workout`): whether there is one, and whether it was done today. */
  workout: { available: boolean; done: boolean };
  /** The weekly challenge (at `/learn-path/challenge`): whether there is one. */
  challenge: { available: boolean };
  /** The written paths, then the skill paths. */
  paths: { id: string; title: string; subtitle?: string; icon: string; done: number; units: number }[];
}

/** The learning framework for packages: `ctx.services.get('learnPath')` (list `learn-path` in `dependsOn`). */
export interface LearnPathService {
  /** Adds a path of units (content as data); it goes away with the plugin that brought it. */
  registerPath(path: LearnPath): Disposable;
  /** Adds an exercise type – the component that plays `Exercise.type === type.id`. */
  registerExerciseType(type: ExerciseType): Disposable;
  /** Adds an instrument's curriculum (skills with levels, as data) that units are generated from. */
  registerCurriculum(curriculum: Curriculum): Disposable;
  stats(): LearnStats;
}

export type { AnswerEvent, Exercise, ExerciseProps, ExerciseType, LearnPath, LearnUnit } from './types';
export type { Curriculum, Skill, SkillKind, Stage } from './curriculum';

declare module '@/plugin-api' {
  interface ServiceMap {
    learnPath: LearnPathService;
  }
}

/** What is registered, for the plugin's own pages (reactive). */
export const registry = {
  paths: shallowReactive<LearnPath[]>([]),
  types: shallowReactive<ExerciseType[]>([]),
  curricula: shallowReactive<Curriculum[]>([]),
};

function add<T>(list: T[], item: T): Disposable {
  list.push(item);
  return {
    dispose: () => {
      const index = list.indexOf(item);
      if (index >= 0) {
        list.splice(index, 1);
      }
    },
  };
}

/** The service, reading the player's progress from `learner`. */
export function createLearnPathService(learner: Pick<Learner, 'xp' | 'streak' | 'seconds' | 'isDone' | 'workoutDone'>): LearnPathService {
  return {
    registerPath: (path) => add(registry.paths, path),
    registerExerciseType: (type) => add(registry.types, type),
    registerCurriculum: (curriculum) => add(registry.curricula, curriculum),
    stats: () => ({
      xp: learner.xp.value,
      streak: learner.streak.value,
      seconds: learner.seconds.value,
      workout: { available: registry.curricula.some((c) => skillPathsOf(c).length), done: learner.workoutDone.value },
      challenge: { available: registry.curricula.some((c) => c.challenge) },
      paths: [...registry.paths, ...registry.curricula.flatMap(skillPathsOf)].map(({ id, title, subtitle, icon, units }) => ({
        id,
        title,
        subtitle,
        icon,
        units: units.length,
        done: units.filter((unit) => learner.isDone(id, unit.id)).length,
      })),
    }),
  };
}

/** Each plugin's registrations are withdrawn when that plugin is switched off. */
export const learnPathOptions = (service: LearnPathService): ProvideOptions<'learnPath'> => ({
  forPlugin: (_plugin, track) => ({
    registerPath: (path) => track(service.registerPath(path)),
    registerExerciseType: (type) => track(service.registerExerciseType(type)),
    registerCurriculum: (curriculum) => track(service.registerCurriculum(curriculum)),
    stats: service.stats,
  }),
});
