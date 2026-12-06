<script setup lang="ts">
import { computed, watchEffect } from 'vue';
import { useStorage, useTitle } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { TwAlert, TwButton, TwSegmentedControl } from '@/shared/ui';
import logo from '../../public/icons/icon-192.png';
import { LANGUAGES, useCatalog, type Language } from './catalog';

/** The plugin portal: header, language, the catalog for the page shown (the list, or one plugin). */
const { t, locale } = useI18n();
const language = useStorage<Language>('tonwerk-portal-language', LANGUAGES.find((value) => value === locale.value) ?? 'en');
watchEffect(() => {
  locale.value = language.value;
  document.documentElement.lang = language.value;
});
const languages = LANGUAGES.map((value) => ({ value, label: value.toUpperCase(), title: t(`portal.language.${value}`) }));

const { data: catalog, error } = useCatalog();
const route = useRoute();
const plugin = computed(() => catalog.value?.plugins.find(({ id }) => id === route.params.id));
useTitle(computed(() => (plugin.value ? `${plugin.value.name[language.value]} · ${t('portal.title')}` : t('portal.title'))));

/** The app's address for "Open Tonwerk" (repository variable APP_URL, at build time); none, no button. */
const appUrl = import.meta.env.VITE_APP_URL as string | undefined;
</script>

<template>
  <div class="mx-auto flex min-h-dvh max-w-6xl flex-col gap-8 px-4 py-6 sm:px-6">
    <header class="flex flex-wrap items-center gap-3">
      <RouterLink to="/" class="mr-auto flex items-center gap-3">
        <img :src="logo" alt="" class="rounded-box size-10" />
        <span class="font-display text-2xl font-semibold">{{ t('portal.title') }}</span>
      </RouterLink>
      <TwSegmentedControl v-model="language" :options="languages" :label="t('portal.language.label')" test-id-prefix="language" />
      <TwButton v-if="appUrl" variant="primary" size="sm" :href="appUrl">{{ t('portal.openApp') }}</TwButton>
    </header>

    <main class="flex-1">
      <TwAlert v-if="error" tone="error">{{ t('portal.failed') }}</TwAlert>
      <p v-else-if="!catalog" class="opacity-70">{{ t('portal.loading') }}</p>
      <RouterView v-else v-slot="{ Component }">
        <component :is="Component" :catalog="catalog" :language="language" />
      </RouterView>
    </main>

    <footer v-if="catalog" class="text-sm opacity-70">
      {{ t('portal.footer', { version: catalog.app }) }}
      <a v-if="catalog.repository" class="underline" :href="`https://github.com/${catalog.repository}`">GitHub</a>
    </footer>
  </div>
</template>
