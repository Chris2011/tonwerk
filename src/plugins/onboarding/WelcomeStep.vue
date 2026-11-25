<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwCheckCard } from '@/shared/ui';
import { GOALS } from './answers';
import type { Onboarding } from './onboarding';
import { useChoices } from './useAnswer';

/** Step 1: what the user would like to do (several answers). */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const goals = useChoices(onboarding, 'goals');
</script>

<template>
  <div class="grid gap-3 sm:grid-cols-2">
    <TwCheckCard
      v-for="goal in GOALS"
      :key="goal"
      :model-value="goals.has(goal)"
      :title="t(`onboarding.goals.${goal}`)"
      :data-testid="`onboarding-goal-${goal}`"
      @update:model-value="(on: boolean) => goals.set(goal, on)"
    />
  </div>
</template>
