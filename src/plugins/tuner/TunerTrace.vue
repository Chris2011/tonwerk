<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Running line of the last few seconds: the newest estimate on the right, in tune in the middle, too high
 * above, too low below. Gaps (no pitch) break the line. Hidden from screen readers like the needle.
 */
const { values, length } = defineProps<{ values: readonly (number | null)[]; length: number }>();
const { t } = useI18n();

const W = 300;
const H = 80;
const RANGE = 50; // cents shown above and below the middle

const y = (cents: number) => H / 2 - (Math.max(-RANGE, Math.min(RANGE, cents)) / RANGE) * (H / 2 - 4);
const band = { top: y(3), height: y(-3) - y(3) };

/** One polyline per unbroken run of values. */
const lines = computed(() => {
  const step = W / (length - 1);
  const offset = length - values.length;
  const runs: string[] = [];
  let current: string[] = [];
  values.forEach((v, i) => {
    if (v === null) {
      if (current.length) {
        runs.push(current.join(' '));
      }
      current = [];
    } else {
      current.push(`${((offset + i) * step).toFixed(1)},${y(v).toFixed(1)}`);
    }
  });
  if (current.length) {
    runs.push(current.join(' '));
  }
  return runs;
});
</script>

<template>
  <div class="relative" aria-hidden="true">
    <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" class="h-20 w-full">
      <rect x="0" :y="band.top" :width="W" :height="band.height" class="fill-success/25" />
      <line x1="0" :y1="H / 2" :x2="W" :y2="H / 2" class="stroke-success" stroke-width="1" vector-effect="non-scaling-stroke" />
      <polyline
        v-for="(points, i) in lines"
        :key="i"
        :points="points"
        class="fill-none stroke-primary"
        stroke-width="2.5"
        stroke-linejoin="round"
        stroke-linecap="round"
        vector-effect="non-scaling-stroke"
      />
    </svg>
    <span class="absolute top-0 left-1 text-[10px] font-medium opacity-60">{{ t('tuner.scale.high') }} ♯</span>
    <span class="absolute bottom-0 left-1 text-[10px] font-medium opacity-60">♭ {{ t('tuner.scale.low') }}</span>
  </div>
</template>
