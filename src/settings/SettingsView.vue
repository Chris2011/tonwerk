<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ModeSetting from './ModeSetting.vue';
import ThemeSetting from './ThemeSetting.vue';
import { byOrder } from '@/shared/contributions';
import { settingsSections } from './settingsSections';
import { TwCard, TwPageHeader } from '@/shared/ui';

const { t } = useI18n();

/** Sections that plugins add (e.g. the language picker), in order. */
const sections = computed(() => byOrder(settingsSections));
</script>

<template>
  <section>
    <TwPageHeader :title="t('settings.title')" :subtitle="t('settings.subtitle')" />
    <TwCard>
      <ModeSetting />
      <ThemeSetting />
      <component :is="section.component" v-for="section in sections" :key="section.id" v-bind="section.props" />
    </TwCard>
  </section>
</template>
