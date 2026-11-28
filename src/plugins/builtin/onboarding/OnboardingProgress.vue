<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Onboarding } from './onboarding';

/** "Step 3 of 6" and a bar – in the assistant and, small, in the header. */
const { onboarding, compact = false } = defineProps<{ onboarding: Onboarding; compact?: boolean }>();
const { t } = useI18n();

const total = computed(() => onboarding.steps.value.length);
/** Steps behind you; the current one counts once you are on it. */
const share = computed(() => `${((onboarding.index.value + 1) / total.value) * 100}%`);
const SIZES = { true: { text: 'text-xs', bar: 'h-1 w-20' }, false: { text: 'mb-2 text-sm', bar: 'h-1.5 w-full' } } as const;
const size = computed(() => SIZES[`${compact}`]);
</script>

<template>
  <!-- Only spans: it also sits inside a button (the header badge). -->
  <span class="block">
    <span class="block opacity-70" :class="size.text" data-testid="onboarding-progress">
      {{ t('onboarding.progress', { step: onboarding.index.value + 1, steps: total }) }}
    </span>
    <span
      class="block overflow-hidden rounded-full bg-base-300"
      :class="size.bar"
      role="progressbar"
      :aria-label="t('onboarding.name')"
      aria-valuemin="1"
      :aria-valuemax="total"
      :aria-valuenow="onboarding.index.value + 1"
    >
      <span class="block h-full bg-primary transition-[width]" :style="{ width: share }" />
    </span>
  </span>
</template>
