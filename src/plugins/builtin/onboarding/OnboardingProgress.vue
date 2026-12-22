<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Onboarding } from './onboarding';

/** "Question 2 of 3", then "Setup 1 of 4", and a bar – in the assistant and, small, in the header. */
const { onboarding, compact = false } = defineProps<{ onboarding: Onboarding; compact?: boolean }>();
const { t } = useI18n();

const progress = onboarding.progress;
const text = computed(() => t(`onboarding.progress.${progress.value.part}`, { step: progress.value.step, steps: progress.value.steps }));
const SIZES = { true: { text: 'text-xs', bar: 'h-1 w-20' }, false: { text: 'mb-2 text-sm', bar: 'h-1.5 w-full' } } as const;
const size = computed(() => SIZES[`${compact}`]);
</script>

<template>
  <!-- Only spans: it also sits inside a button (the header badge). -->
  <span class="block">
    <span class="block opacity-70" :class="size.text" data-testid="onboarding-progress">
      {{ text }}
    </span>
    <span
      class="block overflow-hidden rounded-full bg-base-300"
      :class="size.bar"
      role="progressbar"
      :aria-label="t('onboarding.name')"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(progress.percent)"
      :aria-valuetext="text"
    >
      <span class="block h-full bg-primary transition-[width]" :style="{ width: `${progress.percent}%` }" />
    </span>
  </span>
</template>
