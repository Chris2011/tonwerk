<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwCheckCard, TwSegmentedControl } from '@/shared/ui';
import { HANDS, INSTRUMENTS, playsGuitar } from './answers';
import type { Onboarding } from './onboarding';
import { useAnswer, useChoices } from './useAnswer';

/** Step 3: which instruments (several or none) – switches the packages; for guitars also the playing hand. */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const instruments = useChoices(onboarding, 'instruments');
const hand = useAnswer(onboarding, 'hand');
const handOptions = computed(() => HANDS.map((h) => ({ value: h, label: t(`onboarding.hand.${h}`) })));
// Kept in place (only hidden), so choosing a guitar does not move anything.
const HAND_LOOK = { true: '', false: 'invisible' } as const;
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <TwCheckCard
        v-for="instrument in INSTRUMENTS"
        :key="instrument"
        :model-value="instruments.has(instrument)"
        :title="t(`onboarding.instruments.${instrument}`)"
        :data-testid="`onboarding-instrument-${instrument}`"
        @update:model-value="(on: boolean) => instruments.set(instrument, on)"
      />
    </div>
    <p class="text-sm opacity-70">{{ t('onboarding.instruments.none') }}</p>
    <div class="flex flex-wrap items-center gap-3" :class="HAND_LOOK[`${playsGuitar(onboarding.answers.value)}`]">
      <span class="text-sm">{{ t('onboarding.hand.label') }}</span>
      <TwSegmentedControl v-model="hand" :options="handOptions" :label="t('onboarding.hand.label')" test-id-prefix="onboarding-hand" />
    </div>
  </div>
</template>
