<script setup lang="ts">
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwCard, TwProgress } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import type { AnswerEvent, LearnUnit } from './types';

/**
 * Plays the exercises of a unit one after the other ("Exercise 2 of 5"), each shown by the component of its type;
 * answers feed the repetition of weak items, practice time counts while it is on screen. At the end it reports the
 * share of exercises whose first try was right – a generated training unit moves its level by it.
 */
const { unit, learner } = defineProps<{ unit: LearnUnit; learner: Learner }>();
const emit = defineEmits<{ finished: [score: number] }>();
const { t } = useI18n();

const index = shallowRef(0);
const finished = shallowRef(false);
/** Whether the first try at each exercise was right. */
const firsts = new Map<number, boolean>();
const exercises = computed(() => unit.exercises);
const exercise = computed(() => exercises.value[index.value]);
const component = computed(() => registry.types.find((type) => type.id === exercise.value?.type)?.component);

function onAnswer({ item, correct }: AnswerEvent): void {
  learner.answer(item, correct);
  if (!firsts.has(index.value)) {
    firsts.set(index.value, correct);
  }
}

/** Practice time, counted in steps while the unit is open, on screen and not yet finished (the daily goal). */
const TICK_S = 10;
const visibility = useDocumentVisibility();
useIntervalFn(() => {
  if (!finished.value && visibility.value === 'visible') {
    learner.practise(TICK_S);
  }
}, TICK_S * 1000);

function onDone(): void {
  if (index.value + 1 < exercises.value.length) {
    index.value++;
    return;
  }
  finished.value = true;
  emit('finished', [...firsts.values()].filter(Boolean).length / exercises.value.length);
}
</script>

<template>
  <div v-if="!finished">
    <p class="mb-2 text-sm opacity-70" data-testid="learn-progress">
      {{ t('learn-path.progress', { exercise: index + 1, exercises: exercises.length }) }}
    </p>
    <TwProgress
      :value="index + 1"
      :max="exercises.length"
      :label="t('learn-path.progress', { exercise: index + 1, exercises: exercises.length })"
      class="mb-4"
    />
    <TwCard>
      <!-- Room for the exercise, so the page does not move from one to the next. -->
      <div class="flex min-h-164 flex-col">
        <component :is="component" v-if="component" :key="index" class="flex-1" :exercise="exercise" @answer="onAnswer" @done="onDone" />
        <p v-else class="opacity-70" data-testid="learn-unknown-type">{{ t('learn-path.unknownType', { type: exercise?.type }) }}</p>
      </div>
    </TwCard>
  </div>
</template>
