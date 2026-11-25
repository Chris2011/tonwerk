import { computed, type WritableComputedRef } from 'vue';
import type { Answers } from './answers';
import type { Onboarding } from './onboarding';

/** One answer as a writable ref, for `v-model` in a step. */
export function useAnswer<K extends keyof Answers>(onboarding: Onboarding, key: K): WritableComputedRef<Answers[K]> {
  return computed({
    get: () => onboarding.answers.value[key],
    set: (value) =>
      (onboarding.answers.value = {
        ...onboarding.answers.value,
        [key]: value,
      }),
  });
}

/** A multiple-choice answer: is an option chosen, and choosing or unchoosing it. */
export function useChoices<K extends 'goals' | 'instruments'>(onboarding: Onboarding, key: K) {
  const answer = useAnswer(onboarding, key);
  const has = (option: Answers[K][number]) => (answer.value as string[]).includes(option);
  const set = (option: Answers[K][number], on: boolean) => {
    const others = (answer.value as string[]).filter((o) => o !== option);
    answer.value = (on ? [...others, option] : others) as Answers[K];
  };
  return { has, set };
}
