<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { MODES } from './answers';
import type { Onboarding } from './onboarding';

/** Last step: one big first action that fits the answers, below it what they set up. */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const action = onboarding.firstAction();
const mode = computed(() => MODES[onboarding.answers.value.experience]);
const instruments = computed(() => onboarding.answers.value.instruments.map((i) => t(`onboarding.instruments.${i}`)));
</script>

<template>
  <div class="space-y-6">
    <div v-if="action" class="flex flex-col items-center gap-3 py-4 text-center" data-testid="onboarding-first">
      <p class="grow-0 text-6xl" aria-hidden="true">{{ action.icon }}</p>
      <h2 class="font-display text-2xl font-semibold">{{ t(`onboarding.first.${action.id}.title`) }}</h2>
      <p class="max-w-prose grow-0 text-lg">{{ t(`onboarding.first.${action.id}.text`) }}</p>
      <TwButton variant="primary" size="lg" class="mt-2" data-testid="onboarding-first-go" @click="onboarding.finish(action.to)">
        {{ t(`onboarding.first.${action.id}.go`) }}
      </TwButton>
    </div>
    <ul class="list-inside list-disc space-y-2 text-sm opacity-70" data-testid="onboarding-summary">
      <li>{{ t(`onboarding.done.mode.${mode}`) }}</li>
      <li>
        {{
          instruments.length ? t('onboarding.done.instruments', { instruments: instruments.join(', ') }) : t('onboarding.done.everything')
        }}
      </li>
      <li>{{ t('onboarding.done.again') }}</li>
    </ul>
  </div>
</template>
