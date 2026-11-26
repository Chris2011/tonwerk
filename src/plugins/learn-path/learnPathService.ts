import { shallowReactive } from 'vue';
import type { Disposable, ProvideOptions } from '@/plugin-api';
import type { ExerciseType, LearnPath } from './types';

/** The learning framework for packages: `ctx.services.get('learnPath')` (list `learn-path` in `dependsOn`). */
export interface LearnPathService {
  /** Adds a path of units (content as data); it goes away with the plugin that brought it. */
  registerPath(path: LearnPath): Disposable;
  /** Adds an exercise type – the component that plays `Exercise.type === type.id`. */
  registerExerciseType(type: ExerciseType): Disposable;
}

export type { AnswerEvent, Exercise, ExerciseProps, ExerciseType, LearnPath, LearnUnit } from './types';

declare module '@/plugin-api' {
  interface ServiceMap {
    learnPath: LearnPathService;
  }
}

/** What is registered, for the plugin's own pages (reactive). */
export const registry = { paths: shallowReactive<LearnPath[]>([]), types: shallowReactive<ExerciseType[]>([]) };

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

export const learnPathService: LearnPathService = {
  registerPath: (path) => add(registry.paths, path),
  registerExerciseType: (type) => add(registry.types, type),
};

/** Each plugin's registrations are withdrawn when that plugin is switched off. */
export const learnPathOptions: ProvideOptions<'learnPath'> = {
  forPlugin: (_plugin, track) => ({
    registerPath: (path) => track(learnPathService.registerPath(path)),
    registerExerciseType: (type) => track(learnPathService.registerExerciseType(type)),
  }),
};
