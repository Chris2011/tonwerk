import { computed } from 'vue';
import { challengeKey, scoreToBeat } from './challenge';
import { overviewOf, recordScore } from './overview';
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
    practise: (seconds: number, instrument?: string) => (progress.value = practise(progress.value, today(), seconds, instrument)),
    /** How an exercise of a skill went: the share that was right. */
    scored: (skill: string, share: number) => (progress.value = recordScore(progress.value, skill, share, today())),
    secondsOn: (instrument: string) => progress.value.instruments[instrument] ?? 0,
    overview: (instrument: string) => overviewOf(progress.value, instrument, today()),
    answer: (item: string, correct: boolean) => (progress.value = recordAnswer(progress.value, item, correct)),
    finish: (path: string, unit: string, exercises: number) =>
      (progress.value = {
        ...finishUnit(progress.value, unitKey(path, unit), exercises, today()),
        last: { path, at: new Date().toISOString() },
      }),
    /** The path played last and when; from older progress: the last unit marked done, on the last day of the streak. */
    last(): Progress['last'] {
      const { last, done, streak } = progress.value;
      const key = done.at(-1);
      return last ?? (key ? { path: key.slice(0, key.lastIndexOf('/')), at: streak.last ?? '' } : undefined);
    },
    /** A unit played to the end that finishes nothing (practice): points and streak only. */
    finishPractice: (exercises: number) => (progress.value = credit(progress.value, exercises, today())),
    /** The daily workout: done today? Finishing it gives points and the streak like any unit. */
    workoutDone: computed(() => progress.value.workout === today()),
    finishWorkout: (exercises: number) => (progress.value = { ...credit(progress.value, exercises, today()), workout: today() }),
    /** The weekly challenge: the score to beat, the best this week (0: none yet), and a run played. */
    challengeGoal: (week: string, curriculum: string) => scoreToBeat(progress.value.challenges, week, curriculum),
    challengeBest: (week: string, curriculum: string) => progress.value.challenges[challengeKey(week, curriculum)] ?? 0,
    finishChallenge(week: string, curriculum: string, points: number) {
      const key = challengeKey(week, curriculum);
      const { challenges } = progress.value;
      progress.value = {
        ...credit(progress.value, 1, today()),
        challenges: { ...challenges, [key]: Math.max(challenges[key] ?? 0, points) },
      };
    },
    /** The curriculum the workout and the challenge are for, as last chosen. */
    workoutCurriculum,
    /** Where the training of a skill stands (`<curriculum>/<skill>`): its level and the units played. */
    training: (skill: string) => progress.value.training[skill] ?? { level: 0, units: 0 },
    finishTraining: (skill: string, score: number, levels: number, exercises: number) =>
      (progress.value = finishTraining(progress.value, skill, score, levels, exercises, today())),
  };
}
