<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import type { Onboarding } from './onboarding';
import OnboardingProgress from './OnboardingProgress.vue';

/** Settings section: how far "Getting started" got, and the way back into it – also on phones (no header badge there). */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();

const ACTIONS = {
  new: { label: 'onboarding.setting.open', run: () => onboarding.resume() },
  started: { label: 'onboarding.setting.resume', run: () => onboarding.resume() },
  done: { label: 'onboarding.setting.restart', run: () => onboarding.restart() },
} as const;
const action = computed(() => ACTIONS[onboarding.status.value]);
</script>

<template>
  <fieldset class="fieldset" data-testid="onboarding-setting">
    <legend class="fieldset-legend text-base">{{ t('onboarding.name') }}</legend>
    <p v-if="onboarding.status.value === 'done'" class="text-sm text-success">{{ t('onboarding.setting.done') }}</p>
    <OnboardingProgress v-else :onboarding="onboarding" class="max-w-xs" />
    <div class="mt-2">
      <TwButton data-testid="onboarding-setting-action" @click="action.run()">{{ t(action.label) }}</TwButton>
    </div>
  </fieldset>
</template>
