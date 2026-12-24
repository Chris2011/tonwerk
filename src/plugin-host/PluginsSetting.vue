<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useSettings } from '@/settings/settingsStore';
import { TwButton } from '@/shared/ui';

/** The way to the plugins page in simple mode; pro mode has it in the main navigation. */
const { t } = useI18n();
const settings = useSettings();
</script>

<template>
  <fieldset v-if="settings.mode === 'simple'" class="fieldset">
    <legend class="fieldset-legend text-base">{{ t('plugins.title') }}</legend>
    <p class="text-sm opacity-70">{{ t('plugins.settingHint') }}</p>
    <TwButton to="/plugins" class="justify-self-start" data-testid="settings-plugins">{{ t('commands.openPlugins') }}</TwButton>
  </fieldset>
</template>
