<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard } from '@/shared/ui';
import { LEVEL_UP_ACCURACY, ORIGINAL, type Level } from './engine/arrangement';
import type { RunSummary } from './engine/score';
import TimingChart from './TimingChart.vue';

/**
 * The score of a finished run: points, accuracy, stars, how early or late the hits were, what went wrong and the bars to
 * practise – one tap loops the worst ones, slower.
 */
const { summary, level } = defineProps<{ summary: RunSummary; level: Level }>();
const emit = defineEmits<{ practise: [bar: number]; levelUp: [] }>();
/** A good run below the part as written offers the next level. */
const canLevelUp = computed(() => level < ORIGINAL && summary.accuracy >= LEVEL_UP_ACCURACY);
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
    <TwButton v-if="canLevelUp" variant="primary" class="self-start" data-testid="result-level-up" @click="emit('levelUp')">
      {{ t('play-along.result.levelUp', { level: level + 1 }) }}
    </TwButton>
    <TimingChart v-if="summary.offsets.length" :offsets="summary.offsets" />
    <div v-if="summary.worstBars.length" class="mt-2 flex flex-wrap items-center gap-3">
      <p class="text-sm">
        {{ t('play-along.result.practise') }}
        {{
          summary.worstBars
            .slice(0, 3)
            .map((b) => t('play-along.result.bar', { bar: b.bar + 1, mistakes: b.mistakes }))
            .join(', ')
        }}
      </p>
      <TwButton size="sm" variant="primary" data-testid="result-practise" @click="emit('practise', summary.worstBars[0]!.bar)">
        {{ t('play-along.result.practiseButton', { bar: summary.worstBars[0]!.bar + 1 }) }}
      </TwButton>
    </div>
  </TwCard>
</template>
