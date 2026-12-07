<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { meanOffset, TIMING_RANGE_MS, timingBins } from './engine/timing';

/**
 * How early or late the hits of a run were: a bar per 20 ms from 200 ms early (left) to 200 ms late (right), the
 * middle line is dead on time. One series, so no legend: the title names it; each bar says its numbers on hover, the
 * whole chart in one sentence for screen readers.
 */
const { offsets } = defineProps<{ offsets: readonly number[] }>();
const { t } = useI18n();

const bins = computed(() => timingBins(offsets));
const highest = computed(() => Math.max(1, ...bins.value.map((b) => b.count)));
const mean = computed(() => meanOffset(offsets));
const early = computed(() => offsets.filter((o) => o < 0).length);
const late = computed(() => offsets.filter((o) => o > 0).length);
const meanText = computed(() =>
  mean.value === 0
    ? t('play-along.timing.onTime')
    : t(mean.value < 0 ? 'play-along.timing.meanEarly' : 'play-along.timing.meanLate', { ms: Math.abs(mean.value) }),
);
const binText = (at: number, count: number) => t('play-along.timing.bin', { count, at: at === 0 ? '±0' : `${at > 0 ? '+' : ''}${at}` });
</script>

<template>
  <!-- a div, not a figure: daisyUI lays out a figure inside a card as a centred row -->
  <div class="mt-4" data-testid="timing-chart">
    <p class="mb-2 text-sm font-semibold" data-testid="timing-title">{{ t('play-along.timing.title') }} · {{ meanText }}</p>
    <div
      class="border-base-300 relative flex h-24 items-end gap-0.5 border-b"
      role="img"
      :aria-label="t('play-along.timing.summary', { early, late, total: offsets.length, mean: meanText })"
    >
      <!-- dead on time -->
      <span class="bg-base-content/40 absolute inset-y-0 left-1/2 w-px" aria-hidden="true" />
      <!-- the whole column answers the hover, not only the bar -->
      <span
        v-for="bin in bins"
        :key="bin.at"
        class="flex h-full flex-1 items-end"
        :title="binText(bin.at, bin.count)"
        :data-at="bin.at"
        :data-count="bin.count"
      >
        <span class="bg-primary w-full rounded-t" :style="{ height: `${(bin.count / highest) * 100}%` }" />
      </span>
    </div>
    <div class="mt-1 flex justify-between text-xs opacity-70" aria-hidden="true">
      <span>{{ t('play-along.timing.early', { ms: TIMING_RANGE_MS }) }}</span>
      <span>{{ t('play-along.timing.middle') }}</span>
      <span>{{ t('play-along.timing.late', { ms: TIMING_RANGE_MS }) }}</span>
    </div>
  </div>
</template>
