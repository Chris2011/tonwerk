<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import { computed, shallowRef, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader, TwProgress, TwSegmentedControl } from '@/shared/ui';
import { GOALS, lastDays, type Goal } from './week';
import WeekChart from './WeekChart.vue';

/** "My progress": today against the daily goal, the last seven days, streak and points, and every path. */
const { ctx, goal } = defineProps<{ ctx: PluginContext; goal: Readonly<Ref<Goal>> }>();
const { t } = useI18n();
const learn = ctx.services.get('learnPath');
// Today moves on at midnight; once a minute is often enough.
const now = shallowRef(new Date());
useIntervalFn(() => (now.value = new Date()), 60_000);

const stats = computed(() => learn.stats());
const week = computed(() => lastDays(stats.value.seconds, now.value));
const today = computed(() => week.value.at(-1)!.minutes);
const reached = computed(() => today.value >= goal.value);
const goals = computed(() => GOALS.map((m) => ({ value: String(m), label: t('progress.goalOption', { minutes: m }) })));
const chosen = computed({
  get: () => String(goal.value),
  set: (v: string) => void ctx.commands.execute('progress.setGoal', { minutes: Number(v) }),
});
const TODAY = {
  true: { key: 'progress.today.reached', tone: 'text-success' },
  false: { key: 'progress.today.open', tone: 'opacity-70' },
} as const;
</script>

<template>
  <section>
    <TwPageHeader :title="t('progress.page.title')" :subtitle="t('progress.page.subtitle')" />
    <div class="mx-auto max-w-2xl space-y-6">
      <TwCard data-testid="progress-today">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="font-display text-xl font-semibold">{{ t('progress.today.title') }}</h2>
          <p class="grow-0 text-lg tabular-nums" data-testid="progress-today-minutes">
            {{ t('progress.today.minutes', { minutes: today, goal: goal.value }) }}
          </p>
        </div>
        <TwProgress
          :value="Math.min(today, goal.value)"
          :max="goal.value"
          :label="t('progress.today.minutes', { minutes: today, goal: goal.value })"
        />
        <p class="min-h-6 grow-0 text-sm" :class="TODAY[`${reached}`].tone">{{ t(TODAY[`${reached}`].key) }}</p>
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-sm">{{ t('progress.goal') }}</span>
          <TwSegmentedControl
            v-model="chosen"
            :options="goals"
            :label="t('progress.goal')"
            test-id-prefix="progress-goal"
            data-tour="progress-goal"
          />
        </div>
      </TwCard>

      <TwCard v-if="stats.workout.available" data-testid="progress-workout">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-semibold">{{ t('progress.workout.title') }}</h2>
            <p :class="stats.workout.done ? 'text-success' : 'opacity-70'">
              {{ t(stats.workout.done ? 'progress.workout.done' : 'progress.workout.text') }}
            </p>
          </div>
          <TwButton :variant="stats.workout.done ? 'ghost' : 'primary'" to="/learn-path/workout" data-testid="progress-workout-start">
            {{ t(stats.workout.done ? 'progress.workout.again' : 'progress.workout.start') }}
          </TwButton>
        </div>
      </TwCard>

      <TwCard v-if="stats.challenge.available" data-testid="progress-challenge">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-semibold">{{ t('progress.challenge.title') }}</h2>
            <p class="opacity-70">{{ t('progress.challenge.text') }}</p>
          </div>
          <TwButton to="/learn-path/challenge" data-testid="progress-challenge-open">{{ t('progress.challenge.open') }}</TwButton>
        </div>
      </TwCard>

      <TwCard>
        <h2 class="font-display text-xl font-semibold">{{ t('progress.week') }}</h2>
        <WeekChart :days="week" :goal="goal.value" />
        <div class="flex gap-6 font-medium">
          <span data-testid="progress-streak">🔥 {{ t('progress.streak', { days: stats.streak }, stats.streak) }}</span>
          <span data-testid="progress-xp">⭐ {{ t('progress.xp', { xp: stats.xp }) }}</span>
        </div>
      </TwCard>

      <TwCard>
        <h2 class="font-display text-xl font-semibold">{{ t('progress.paths') }}</h2>
        <p v-if="!stats.paths.length" class="grow-0 opacity-70">{{ t('progress.noPaths') }}</p>
        <ul class="space-y-4">
          <li v-for="path in stats.paths" :key="path.id" class="space-y-1" :data-testid="`progress-path-${path.id}`">
            <div class="flex items-baseline justify-between gap-3">
              <span>
                <span aria-hidden="true">{{ path.icon }}</span>
                {{ t(path.title) }}
                <span v-if="path.subtitle" class="text-sm opacity-70">· {{ t(path.subtitle) }}</span>
              </span>
              <span class="text-sm tabular-nums">{{ t('progress.units', { done: path.done, units: path.units }) }}</span>
            </div>
            <TwProgress :value="path.done" :max="path.units" :label="t('progress.units', { done: path.done, units: path.units })" />
          </li>
        </ul>
      </TwCard>
    </div>
  </section>
</template>
