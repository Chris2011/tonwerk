<script setup lang="ts">
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwProgress } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { instrumentOf } from './overview';
import type { AnswerEvent, LearnUnit } from './types';

/**
 * Plays the exercises of a unit one after the other ("Exercise 2 of 5"), each shown by the component of its type;
 * answers feed the repetition of weak items, practice time counts while it is on screen. At the end it reports the
 * share that was right at the first try (of a song, the share of its notes) – a generated training unit moves its level by it.
 */
const { unit, learner, instrument } = defineProps<{
  unit: LearnUnit;
  learner: Learner;
  /** Whose path or curriculum it is of (its id): the time counts for that instrument. */
  instrument?: string;
}>();
const emit = defineEmits<{ finished: [score: number] }>();
const { t } = useI18n();

const index = shallowRef(0);
const finished = shallowRef(false);
/** How each exercise went: its first try – of a song, the first try at every note. */
const tries = new Map<number, { right: number; total: number }>();
const exercises = computed(() => unit.exercises);
const exercise = computed(() => exercises.value[index.value]);
const component = computed(() => registry.types.find((type) => type.id === exercise.value?.type)?.component);

function onAnswer({ item, correct }: AnswerEvent): void {
  learner.answer(item, correct);
  const was = tries.get(index.value);
  if (!was || exercise.value?.type === 'song') {
    tries.set(index.value, { right: (was?.right ?? 0) + (correct ? 1 : 0), total: (was?.total ?? 0) + 1 });
  }
}

/** Practice time, counted in steps while the unit is open, on screen and not yet finished (the daily goal). */
const TICK_S = 10;
const visibility = useDocumentVisibility();
useIntervalFn(() => {
  if (!finished.value && visibility.value === 'visible') {
    learner.practise(TICK_S, instrument && instrumentOf(instrument));
  }
}, TICK_S * 1000);

function onDone(): void {
  const result = tries.get(index.value);
  if (result && exercise.value?.skill) {
    learner.scored(exercise.value.skill as string, result.right / result.total);
  }
  if (index.value + 1 < exercises.value.length) {
    index.value++;
    return;
  }
  finished.value = true;
  emit('finished', [...tries.values()].reduce((sum, { right, total }) => sum + right / total, 0) / exercises.value.length);
}
</script>

<template>
  <div v-if="!finished">
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <TwButton variant="ghost" size="sm" to="/learn-path" data-testid="learn-leave">← {{ t('learn-path.result.back') }}</TwButton>
      <p class="grow-0 text-sm opacity-70" data-testid="learn-progress">
        {{ t('learn-path.progress', { exercise: index + 1, exercises: exercises.length }) }}
      </p>
    </div>
    <TwProgress
      :value="index + 1"
      :max="exercises.length"
      :label="t('learn-path.progress', { exercise: index + 1, exercises: exercises.length })"
      class="mb-4"
    />
    <p v-if="exercise?.part" class="mb-2 font-display text-lg font-semibold" data-testid="learn-part">{{ t(exercise.part as string) }}</p>
    <TwCard>
      <!-- Room for the exercise, so the page does not move from one to the next. -->
      <div class="flex min-h-164 flex-col">
        <component :is="component" v-if="component" :key="index" class="flex-1" :exercise="exercise" @answer="onAnswer" @done="onDone" />
        <p v-else class="opacity-70" data-testid="learn-unknown-type">{{ t('learn-path.unknownType', { type: exercise?.type }) }}</p>
      </div>
    </TwCard>
  </div>
</template>
