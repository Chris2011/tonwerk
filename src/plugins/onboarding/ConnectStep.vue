<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import type { Onboarding } from './onboarding';
import { useLevelTest } from './useLevelTest';

/** Step: how to connect the instrument, then the level test – strum a string and watch the bar move. */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const test = useLevelTest(onboarding.input);

/** The usual ways in, as data; texts under `onboarding.connect.ways.<id>`. */
const WAYS = [
  { id: 'builtin', icon: '🎙️' },
  { id: 'interface', icon: '🔌' },
  { id: 'ipad', icon: '📱' },
] as const;
/** One line under the bar, always there (so nothing moves): what is happening or what went wrong. */
const state = computed(() => {
  if (test.error.value) {
    return 'error';
  }
  return test.heard.value ? 'heard' : test.status.value;
});
const STATE_TONES = { idle: 'opacity-70', starting: 'opacity-70', listening: '', heard: 'text-success', error: 'text-error' } as const;
const message = computed(() =>
  test.error.value ? t(`errors.${test.error.value.code}`, test.error.value.params ?? {}) : t(`onboarding.connect.status.${state.value}`),
);
const BAR_TONES = { true: 'bg-error', false: 'bg-success' } as const;
const MIC = {
  idle: 'onboarding.connect.start',
  starting: 'onboarding.connect.status.starting',
  listening: 'onboarding.connect.stop',
} as const;
</script>

<template>
  <div class="space-y-5">
    <ul class="grid gap-3 sm:grid-cols-3">
      <!-- A row with the icon left on phones, a small card on wider screens. -->
      <li v-for="way in WAYS" :key="way.id" class="flex gap-3 rounded-box border border-base-300 p-3 sm:flex-col sm:gap-1">
        <span class="text-2xl" aria-hidden="true">{{ way.icon }}</span>
        <span>
          <span class="block font-medium">{{ t(`onboarding.connect.ways.${way.id}.title`) }}</span>
          <span class="text-sm opacity-70">{{ t(`onboarding.connect.ways.${way.id}.text`) }}</span>
        </span>
      </li>
    </ul>

    <div class="space-y-3">
      <TwButton
        variant="primary"
        :disabled="test.status.value === 'starting'"
        data-testid="onboarding-connect-start"
        @click="test.status.value === 'listening' ? test.stop() : test.start()"
      >
        {{ t(MIC[test.status.value]) }}
      </TwButton>
      <div
        class="h-4 overflow-hidden rounded-full bg-base-300"
        role="meter"
        :aria-label="t('onboarding.connect.level')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(test.level.value * 100)"
        data-testid="onboarding-level"
      >
        <div class="h-full" :class="BAR_TONES[`${test.clipping.value}`]" :style="{ width: `${test.level.value * 100}%` }" />
      </div>
      <p class="min-h-12 text-sm" :class="STATE_TONES[state]" aria-live="polite" data-testid="onboarding-connect-status">
        {{ message }}
      </p>
    </div>
  </div>
</template>
