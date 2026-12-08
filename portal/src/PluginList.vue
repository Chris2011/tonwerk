<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwIcon, TwInput, TwLinkCard, TwPageHeader } from '@/shared/ui';
import type { Catalog, Language } from './catalog';
import InstallActions from './InstallActions.vue';

/** Every plugin as a card, by package, with a search over names and descriptions. */
const { catalog, language } = defineProps<{ catalog: Catalog; language: Language }>();
const { t } = useI18n();

const query = ref('');
const found = computed(() => {
  const words = query.value.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return catalog.plugins.filter((plugin) => {
    const text = `${plugin.name[language]} ${plugin.description[language]} ${plugin.id}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
});
const groups = computed(() =>
  catalog.packages
    .map((pkg) => ({ ...pkg, plugins: found.value.filter((plugin) => plugin.package === pkg.id) }))
    .filter(({ plugins }) => plugins.length),
);
</script>

<template>
  <TwPageHeader :title="t('portal.list.title')" :subtitle="t('portal.list.subtitle', { count: catalog.plugins.length })" />
  <p class="mb-4 max-w-2xl">{{ t('portal.install.howTo') }}</p>
  <label class="mb-8 block max-w-md">
    <span class="sr-only">{{ t('portal.list.search') }}</span>
    <TwInput v-model="query" type="search" :placeholder="t('portal.list.search')" data-testid="portal-search" />
  </label>
  <p v-if="!groups.length" class="opacity-70">{{ t('portal.list.none') }}</p>
  <section v-for="group in groups" :key="group.id" class="mb-10" :data-package="group.id">
    <h2 class="font-display text-2xl font-semibold">{{ group.name[language] }}</h2>
    <p class="mb-4 opacity-70">{{ group.text[language] }}</p>
    <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <li v-for="plugin in group.plugins" :key="plugin.id">
        <TwLinkCard
          :title="plugin.name[language]"
          :icon-src="plugin.icon"
          :description="plugin.description[language]"
          :meta="plugin.version ? t('portal.version', { version: plugin.version }) : plugin.author"
          :to="`/plugins/${plugin.id}`"
          data-testid="portal-plugin"
        >
          <!-- its screenshot, or – for a plugin without a page of its own – its icon, large -->
          <template #cover>
            <img
              v-if="plugin.screenshot"
              :src="plugin.screenshot"
              alt=""
              loading="lazy"
              class="border-base-300 aspect-video w-full border-b object-cover object-top"
            />
            <span v-else class="border-base-300 bg-base-200 text-primary flex aspect-video w-full items-center justify-center border-b">
              <TwIcon :src="plugin.icon" size="xl" />
            </span>
          </template>
          <template #actions>
            <InstallActions :plugin="plugin" />
          </template>
        </TwLinkCard>
      </li>
    </ul>
  </section>
</template>
