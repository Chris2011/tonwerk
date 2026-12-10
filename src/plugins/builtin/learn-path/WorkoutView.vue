<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader, TwSelect } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import PlayAlongButton from './PlayAlongButton.vue';
import { dayOf, XP_PER_EXERCISE } from './progress';
import { skillPathsOf } from './skillPaths';
import type { LearnUnit } from './types';
import UnitPlayer from './UnitPlayer.vue';
import { makeWorkout } from './workout';

/** The daily workout: pick the instrument, play it through; once a day it counts as done. */
const { learner, ctx } = defineProps<{ learner: Learner; ctx: PluginContext }>();
const { t } = useI18n();

const curricula = computed(() => registry.curricula.filter((c) => skillPathsOf(c).length));
const options = computed(() => curricula.value.map((c) => ({ value: c.id, label: t(c.title) })));
const chosen = computed(() => curricula.value.find((c) => c.id === learner.workoutCurriculum.value) ?? curricula.value[0]);

const PARTS = [
  { id: 'warmUp', icon: '🔥' },
  { id: 'new', icon: '✨' },
  { id: 'weak', icon: '🎯' },
  { id: 'song', icon: '🎵' },
];
/** Made at the start: the answers change the weak spots, and the workout must not change while it is played. */
const unit = shallowRef<LearnUnit>();
const score = shallowRef<number>();
function start(): void {
  score.value = undefined;
  unit.value =
    chosen.value &&
    makeWorkout(
      { curriculum: chosen.value, day: dayOf(new Date()), isDone: learner.isDone, weak: learner.weakest(20) },
      ctx.services.get('theory'),
    );
}
function onFinished(right: number): void {
  score.value = right;
  learner.finishWorkout(unit.value!.exercises.length);
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="workout">
    <TwPageHeader :title="t('learn-path.workout.title')" :subtitle="t('learn-path.workout.subtitle')" />
    <UnitPlayer
      :instrument="chosen!.id"
      v-if="unit && score === undefined"
      :key="unit.id"
      :unit="unit"
      :learner="learner"
      @finished="onFinished"
    />
    <TwCard v-else-if="unit" class="text-center" data-testid="workout-result">
      <p class="text-5xl" aria-hidden="true">💪</p>
      <p class="font-display text-2xl font-semibold">{{ t('learn-path.workout.done') }}</p>
      <p>
        {{ t('learn-path.training.score', { right: Math.round(score! * unit.exercises.length), total: unit.exercises.length }) }}
      </p>
      <p>⭐ {{ t('learn-path.result.xp', { xp: unit.exercises.length * XP_PER_EXERCISE }) }}</p>
      <p>🔥 {{ t('learn-path.streak', { days: learner.streak.value }, learner.streak.value) }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <PlayAlongButton :ctx="ctx" :id="unit.id" :unit="unit" />
        <TwButton variant="primary" to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
      </div>
    </TwCard>
    <TwCard v-else-if="chosen">
      <p v-if="learner.workoutDone.value" class="grow-0 font-medium text-success" data-testid="workout-done">
        ✓ {{ t('learn-path.workout.doneToday') }}
      </p>
      <ol class="space-y-2">
        <li v-for="part in PARTS" :key="part.id" class="flex items-center gap-3">
          <span class="text-2xl" aria-hidden="true">{{ part.icon }}</span>
          {{ t(`learn-path.workout.about.${part.id}`) }}
        </li>
      </ol>
      <div class="flex flex-wrap items-center gap-3">
        <TwSelect
          v-if="options.length > 1"
          :model-value="chosen.id"
          :options="options"
          :label="t('learn-path.workout.instrument')"
          data-testid="workout-instrument"
          @update:model-value="learner.workoutCurriculum.value = $event"
        />
        <TwButton variant="primary" data-testid="workout-start" @click="start">
          {{ t(learner.workoutDone.value ? 'learn-path.unit.again' : 'learn-path.workout.start') }}
        </TwButton>
      </div>
    </TwCard>
    <p v-else class="opacity-70">{{ t('learn-path.empty') }}</p>
  </section>
</template>
