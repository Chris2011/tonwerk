<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import type { Onboarding } from './onboarding';
import OnboardingProgress from './OnboardingProgress.vue';

/**
 * Header (wide screens only – below that the header has no room): how far the assistant got, until it is
 * finished; a click goes on where it was left. Help and settings offer the same everywhere.
 */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
</script>

<template>
  <TwButton
    v-if="onboarding.status.value !== 'done'"
    variant="ghost"
    size="sm"
    class="hidden h-auto gap-2 py-1 text-left xl:inline-flex"
    data-testid="onboarding-badge"
    @click="onboarding.open()"
  >
    <span class="text-xs font-medium">{{ t('onboarding.name') }}</span>
    <OnboardingProgress :onboarding="onboarding" compact />
  </TwButton>
</template>
