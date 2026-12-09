import { computed } from 'vue';
import { persisted, type PluginContext } from '@/plugin-api';
import {
  credit,
  dayOf,
  finishTraining,
  finishUnit,
  NO_PROGRESS,
  practise,
  recordAnswer,
  streakToday,
  unitKey,
  weakest,
  type Progress,
} from './progress';

export type Learner = ReturnType<typeof createLearner>;

/** The player's progress for the pages: kept in the plugin storage, changed only through these functions. */
export function createLearner(ctx: PluginContext, today: () => string = () => dayOf(new Date())) {
  const progress = persisted<Progress>(ctx.storage, 'progress', NO_PROGRESS, (p) => ({ ...NO_PROGRESS, ...p }));

  const workoutCurriculum = persisted<string>(ctx.storage, 'workoutCurriculum', '');

  const isDone = (path: string, unit: string) => progress.value.done.includes(unitKey(path, unit));
  /** Units open in order: the first, and each one after a finished one. */
  const isOpen = (path: { id: string; units: readonly { id: string }[] }, index: number) =>
    index === 0 || isDone(path.id, path.units[index - 1]!.id);

  return {
    xp: computed(() => progress.value.xp),
    seconds: computed(() => progress.value.seconds),
    streak: computed(() => streakToday(progress.value, today())),
    isDone,
    isOpen,
    weakest: (count: number) => weakest(progress.value, count),
    practise: (seconds: number) => (progress.value = practise(progress.value, today(), seconds)),
    answer: (item: string, correct: boolean) => (progress.value = recordAnswer(progress.value, item, correct)),
    finish: (path: string, unit: string, exercises: number) =>
      (progress.value = finishUnit(progress.value, unitKey(path, unit), exercises, today())),
    /** A unit played to the end that finishes nothing (practice): points and streak only. */
    finishPractice: (exercises: number) => (progress.value = credit(progress.value, exercises, today())),
    /** The daily workout: done today? Finishing it gives points and the streak like any unit. */
    workoutDone: computed(() => progress.value.workout === today()),
    finishWorkout: (exercises: number) => (progress.value = { ...credit(progress.value, exercises, today()), workout: today() }),
    /** The curriculum it trains, as last chosen. */
    workoutCurriculum,
    /** Where the training of a skill stands (`<curriculum>/<skill>`): its level and the units played. */
    training: (skill: string) => progress.value.training[skill] ?? { level: 0, units: 0 },
    finishTraining: (skill: string, score: number, levels: number, exercises: number) =>
      (progress.value = finishTraining(progress.value, skill, score, levels, exercises, today())),
  };
}
