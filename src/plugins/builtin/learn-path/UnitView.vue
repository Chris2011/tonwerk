<script setup lang="ts">
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { TwButton, TwCard, TwPageHeader, TwProgress } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { XP_PER_EXERCISE } from './progress';
import type { AnswerEvent } from './types';

/**
 * Plays one unit: its exercises one after the other ("Exercise 2 of 5"), each shown by the component of its
 * type; answers feed the repetition of weak items. At the end: the points and the streak.
 */
const { learner } = defineProps<{ learner: Learner }>();
const { t } = useI18n();
const route = useRoute();

const path = computed(() => registry.paths.find((p) => p.id === route.params.path));
const unit = computed(() => path.value?.units.find((u) => u.id === route.params.unit));
const index = shallowRef(0);
const finished = shallowRef(false);
const exercises = computed(() => unit.value?.exercises ?? []);
const exercise = computed(() => exercises.value[index.value]);
const component = computed(() => registry.types.find((type) => type.id === exercise.value?.type)?.component);

const onAnswer = ({ item, correct }: AnswerEvent) => learner.answer(item, correct);

/** Practice time, counted in steps while a unit is open, on screen and not yet finished (the daily goal). */
const TICK_S = 10;
const visibility = useDocumentVisibility();
useIntervalFn(() => {
  if (unit.value && !finished.value && visibility.value === 'visible') {
    learner.practise(TICK_S);
  }
}, TICK_S * 1000);
function onDone(): void {
  if (index.value + 1 < exercises.value.length) {
    index.value++;
    return;
  }
  learner.finish(path.value!.id, unit.value!.id, exercises.value.length);
  finished.value = true;
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="learn-unit">
    <TwPageHeader :title="unit ? t(unit.title) : t('learn-path.missing')" :subtitle="path ? t(path.title) : undefined" />
    <template v-if="unit && !finished">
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
    </template>
    <TwCard v-else-if="finished" class="text-center" data-testid="learn-result">
      <p class="text-5xl" aria-hidden="true">🎉</p>
      <p class="font-display text-2xl font-semibold">{{ t('learn-path.result.title') }}</p>
      <p data-testid="learn-result-xp">⭐ {{ t('learn-path.result.xp', { xp: exercises.length * XP_PER_EXERCISE }) }}</p>
      <p>🔥 {{ t('learn-path.streak', { days: learner.streak.value }, learner.streak.value) }}</p>
      <div>
        <TwButton variant="primary" to="/learn-path" data-testid="learn-back">{{ t('learn-path.result.back') }}</TwButton>
      </div>
    </TwCard>
    <TwButton v-else to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
  </section>
</template>
