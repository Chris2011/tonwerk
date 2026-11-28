<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { MODES, packagesFor } from './answers';
import type { Onboarding } from './onboarding';

/** Last step: what the answers set up. The home page shows the chosen packages from now on. */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const mode = computed(() => MODES[onboarding.answers.value.experience]);
const packages = computed(() => packagesFor(onboarding.answers.value).map((p) => t(`plugins.packages.${p}.name`)));
</script>

<template>
  <ul class="list-inside list-disc space-y-2" data-testid="onboarding-summary">
    <li>{{ t(`onboarding.done.mode.${mode}`) }}</li>
    <li>
      {{ packages.length ? t('onboarding.done.packages', { packages: packages.join(', ') }) : t('onboarding.done.noPackages') }}
    </li>
    <li>{{ t('onboarding.done.again') }}</li>
  </ul>
</template>
