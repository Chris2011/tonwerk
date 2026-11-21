<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import GlossaryTerm from '@/glossary/GlossaryTerm.vue';
import PluginCard from './PluginCard.vue';
import { usePluginList } from './usePluginList';
import { useSettings } from '@/settings/settingsStore';
import { TwPageHeader } from '@/shared/ui';

const { t } = useI18n();
const settings = useSettings();
const { plugins, setEnabled } = usePluginList();
</script>

<template>
  <section>
    <TwPageHeader :title="t('plugins.title')" :subtitle="t('plugins.subtitle')">
      <template #title>
        <GlossaryTerm id="plugin">{{ t('plugins.title') }}</GlossaryTerm>
      </template>
    </TwPageHeader>
    <ul class="space-y-3" data-testid="plugin-list">
      <PluginCard v-for="p in plugins" :key="p.manifest.id" :plugin="p" :show-details="settings.mode === 'pro'" @toggle="setEnabled" />
    </ul>
    <p v-if="!plugins.length" class="opacity-70">{{ t('plugins.empty') }}</p>
  </section>
</template>
