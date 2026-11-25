<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AppError } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import type { Onboarding } from './onboarding';

/** Step: measure the delay speaker → microphone with a few clicks (the same test as in the settings). */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();

const measuring = shallowRef(false);
const ms = shallowRef(onboarding.input.latency.ms());
const error = shallowRef<AppError>();

async function measure(): Promise<void> {
  measuring.value = true;
  error.value = undefined;
  const result = await onboarding.measureLatency();
  measuring.value = false;
  if ('ms' in result) {
    ms.value = result.ms;
  } else {
    error.value = result.error;
  }
}

const state = computed(() => {
  if (error.value) {
    return 'error';
  }
  return ms.value === null ? 'none' : 'done';
});
const TONES = { none: 'opacity-70', done: 'text-success', error: 'text-error' } as const;
const MESSAGES = {
  none: () => t('onboarding.latency.none'),
  done: () => t('onboarding.latency.done', { ms: ms.value }),
  error: () => t(`errors.${error.value!.code}`, error.value!.params ?? {}),
} as const;
const BUTTON = { true: 'latency.measuring', false: 'latency.measure' } as const;
</script>

<template>
  <div class="space-y-4">
    <p>{{ t('latency.text') }}</p>
    <TwButton variant="primary" :disabled="measuring" data-testid="onboarding-latency-measure" @click="measure">
      {{ t(BUTTON[`${measuring}`]) }}
    </TwButton>
    <p class="min-h-12 text-sm" :class="TONES[state]" aria-live="polite" data-testid="onboarding-latency-status">
      {{ MESSAGES[state]() }}
    </p>
    <p class="text-sm opacity-70">{{ t('onboarding.latency.later') }}</p>
  </div>
</template>
