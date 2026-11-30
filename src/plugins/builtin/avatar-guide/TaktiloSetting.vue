<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwToggle } from '@/shared/ui';
import type { Guide } from './guide';

/** Settings section: Taktilo in the corner, on or off (the help stays the same either way). */
const { guide } = defineProps<{ guide: Guide }>();
const { t } = useI18n();
</script>

<template>
  <fieldset class="fieldset" data-testid="taktilo-setting">
    <legend class="fieldset-legend text-base">{{ t('avatar-guide.page.title') }}</legend>
    <TwToggle v-model="guide.shown.value" :label="t('avatar-guide.setting.show')" data-testid="taktilo-shown" />
    <p class="text-sm opacity-70">{{ t('avatar-guide.setting.hint') }}</p>
  </fieldset>
</template>
