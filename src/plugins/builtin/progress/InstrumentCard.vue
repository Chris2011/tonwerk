<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ServiceMap } from '@/plugin-api';
import { TwCard, TwProgress } from '@/shared/ui';
import AccuracyChart from './AccuracyChart.vue';

type Instrument = ReturnType<ServiceMap['learnPath']['stats']>['instruments'][number];

/** One instrument: time practised, accuracy over the weeks, strongest and weakest skill, and how far each path is. */
const { instrument } = defineProps<{ instrument: Instrument }>();
const { t } = useI18n();

const minutes = computed(() => Math.floor(instrument.seconds / 60));
const practised = computed(() => instrument.weeks.some((w) => w.share !== null));
const time = computed(() =>
  minutes.value === 0 && (practised.value || instrument.seconds > 0)
    ? t('progress.lessThanAMinute')
    : t('progress.practised', { minutes: minutes.value }, minutes.value),
);
const skills = computed(() =>
  [
    { id: 'strongest', icon: '💪', skill: instrument.strongest },
    { id: 'weakest', icon: '🎯', skill: instrument.weakest },
  ].flatMap(({ id, icon, skill }) => (skill ? [{ id, icon, title: skill.title, percent: Math.round(skill.share * 100) }] : [])),
);
</script>

<template>
  <TwCard as="section" :data-testid="`progress-instrument-${instrument.id}`">
    <div class="flex items-baseline justify-between gap-3">
      <h2 class="font-display text-xl font-semibold">
        <span aria-hidden="true">{{ instrument.icon }}</span> {{ t(instrument.title) }}
      </h2>
      <span class="text-sm tabular-nums" data-testid="instrument-minutes">{{ time }}</span>
    </div>
    <template v-if="practised">
      <p class="grow-0 text-sm opacity-70">{{ t('progress.accuracy.title') }}</p>
      <AccuracyChart :weeks="instrument.weeks" :label="t('progress.accuracy.title')" />
    </template>
    <dl v-if="skills.length" class="space-y-1">
      <div v-for="skill in skills" :key="skill.id" class="flex flex-wrap items-baseline gap-x-2" :data-testid="`instrument-${skill.id}`">
        <dt class="text-sm opacity-70">
          <span aria-hidden="true">{{ skill.icon }}</span> {{ t(`progress.${skill.id}`) }}
        </dt>
        <dd>{{ t(skill.title) }} · {{ t('progress.accuracy.percent', { percent: skill.percent }) }}</dd>
      </div>
    </dl>
    <ul class="space-y-4">
      <li v-for="path in instrument.paths" :key="path.id" class="space-y-1" :data-testid="`progress-path-${path.id}`">
        <div class="flex items-baseline justify-between gap-3">
          <span>
            <span aria-hidden="true">{{ path.icon }}</span>
            {{ t(path.title) }}
          </span>
          <span class="shrink-0 text-sm tabular-nums">{{ t('progress.units', { done: path.done, units: path.units }) }}</span>
        </div>
        <TwProgress :value="path.done" :max="path.units" :label="t('progress.units', { done: path.done, units: path.units })" />
      </li>
    </ul>
  </TwCard>
</template>
