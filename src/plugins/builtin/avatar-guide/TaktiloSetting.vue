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
    <TwToggle
      v-model="guide.speaks.value"
      class="mt-2"
      :label="t('avatar-guide.setting.speaks')"
      :disabled="!guide.voice.available()"
      data-testid="taktilo-speaks"
    />
    <p class="text-sm opacity-70">{{ t(guide.voice.available() ? 'avatar-guide.setting.speaksHint' : 'avatar-guide.setting.noVoice') }}</p>
  </fieldset>
</template>
