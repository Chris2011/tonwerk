<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwCard } from '@/shared/ui';
import type { RunSummary } from './engine/score';

/** The score of a finished run: points, accuracy, stars, what went wrong and the bars to practise. */
const { summary } = defineProps<{ summary: RunSummary }>();
const { t } = useI18n();

const STAR_LOOKS = { true: 'text-warning', false: 'opacity-25' } as const;
/** The whole song's stars: those of its weakest section. */
const stars = computed(() => Math.min(...summary.sections.map((s) => s.stars)));
const figures = computed(() => [
  { id: 'points', value: summary.points },
  { id: 'accuracy', value: `${Math.round(summary.accuracy * 100)} %` },
  { id: 'hits', value: `${summary.hits} (${summary.perfect})` },
  { id: 'wrong', value: summary.wrong },
  { id: 'missed', value: summary.missed },
  { id: 'streak', value: summary.longestStreak },
]);
</script>

<template>
  <TwCard data-testid="play-along-result">
    <p class="text-2xl" role="img" :aria-label="t('play-along.result.stars', { stars })">
      <span v-for="i in 3" :key="i" :class="STAR_LOOKS[`${i <= stars}`]" aria-hidden="true">★</span>
    </p>
    <dl class="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
      <div v-for="figure in figures" :key="figure.id" class="flex justify-between gap-2">
        <dt class="opacity-70">{{ t(`play-along.result.${figure.id}`) }}</dt>
        <dd class="font-semibold tabular-nums" :data-testid="`result-${figure.id}`">{{ figure.value }}</dd>
      </div>
    </dl>
    <p v-if="summary.worstBars.length" class="mt-2 text-sm">
      {{ t('play-along.result.practise') }}
      {{
        summary.worstBars
          .slice(0, 3)
          .map((b) => t('play-along.result.bar', { bar: b.bar + 1, mistakes: b.mistakes }))
          .join(', ')
      }}
    </p>
  </TwCard>
</template>
