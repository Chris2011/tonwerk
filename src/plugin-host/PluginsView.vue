<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import GlossaryTerm from '@/glossary/GlossaryTerm.vue';
import PluginGroupSection from './PluginGroupSection.vue';
import { usePluginList } from './usePluginList';
import { useSettings } from '@/settings/settingsStore';
import { TwPageHeader } from '@/shared/ui';

const { t } = useI18n();
const settings = useSettings();
const { plugins, groups, setEnabled, setPackageEnabled } = usePluginList();
</script>

<template>
  <section>
    <TwPageHeader :title="t('plugins.title')" :subtitle="t('plugins.subtitle')">
      <template #title>
        <GlossaryTerm id="plugin">{{ t('plugins.title') }}</GlossaryTerm>
      </template>
    </TwPageHeader>
    <div class="space-y-8" data-testid="plugin-list">
      <PluginGroupSection
        v-for="g in groups"
        :key="g.id"
        :group="g"
        :show-details="settings.mode === 'pro'"
        @toggle="setEnabled"
        @toggle-package="setPackageEnabled"
      />
    </div>
    <p v-if="!plugins.length" class="opacity-70">{{ t('plugins.empty') }}</p>
  </section>
</template>
