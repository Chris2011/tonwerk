<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwChoiceCard } from '@/shared/ui';
import { EXPERIENCES } from './answers';
import type { Onboarding } from './onboarding';
import { useAnswer } from './useAnswer';

/** Step 2: how much the user has played – sets simple or pro mode. */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const experience = useAnswer(onboarding, 'experience');
</script>

<template>
  <div class="grid gap-3">
    <TwChoiceCard
      v-for="level in EXPERIENCES"
      :key="level"
      v-model="experience"
      name="onboarding-experience"
      :value="level"
      :title="t(`onboarding.experience.${level}.title`)"
      :hint="t(`onboarding.experience.${level}.hint`)"
      :data-testid="`onboarding-experience-${level}`"
    />
  </div>
</template>
