<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { tunerInstrumentFor } from './answers';
import type { Onboarding } from './onboarding';

/**
 * Step: tune the instrument with the tuner's small panel (service `tuner`). It never blocks – "Next" works
 * any time – but says when every string is green. Without the tuner (Riffwerk off) it says so instead.
 */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const panel = onboarding.tunerPanel();
const instrument = tunerInstrumentFor(onboarding.answers.value);
const allTuned = shallowRef(false);
const HINTS = {
  true: { key: 'onboarding.tune.allTuned', tone: 'text-success' },
  false: { key: 'onboarding.tune.hint', tone: '' },
} as const;
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm" :class="HINTS[`${allTuned}`].tone" aria-live="polite" data-testid="onboarding-tune-hint">
      {{ t(HINTS[`${allTuned}`].key) }}
    </p>
    <component :is="panel" v-if="panel" :instrument="instrument" @all-tuned="allTuned = true" />
    <p v-else class="opacity-70" data-testid="onboarding-tune-off">{{ t('onboarding.tune.off') }}</p>
  </div>
</template>
