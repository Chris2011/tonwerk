<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge, TwButton, TwCard, TwIcon, TwPageHeader } from '@/shared/ui';
import { sourceUrl, installAddress, type Catalog, type Language } from './catalog';
import InstallActions from './InstallActions.vue';

/** One plugin: its screenshot, package, version, what it may use and needs, and its files on GitHub. */
const { catalog, id, language } = defineProps<{ catalog: Catalog; id: string; language: Language }>();
const { t, te } = useI18n();

const plugin = computed(() => catalog.plugins.find((other) => other.id === id));
const pkg = computed(() => catalog.packages.find((entry) => entry.id === plugin.value?.package));
const needs = computed(() =>
  (plugin.value?.dependsOn ?? []).map(
    (other) => catalog.plugins.find(({ id: known }) => known === other) ?? { id: other, name: undefined },
  ),
);
const permission = (name: string) => (te(`portal.permissions.${name}`) ? t(`portal.permissions.${name}`) : name);
/** README and changelog on GitHub – only with a repository (not in a local build). */
const links = computed(() => {
  const shown = plugin.value;
  const files = shown ? [...(shown.readme ? [['readme', 'README.md']] : []), ['changelog', 'CHANGELOG.md']] : [];
  return files.flatMap(([label, file]) => {
    const href = shown && sourceUrl(catalog, shown, file!);
    return href ? [{ label: t(`portal.page.${label}`), href }] : [];
  });
});
</script>

<template>
  <TwButton variant="ghost" size="sm" to="/" class="mb-4">← {{ t('portal.page.back') }}</TwButton>
  <p v-if="!plugin" class="opacity-70">{{ t('portal.page.unknown', { id }) }}</p>
  <article v-else data-testid="portal-page" :data-plugin="plugin.id">
    <TwPageHeader :title="plugin.name[language]" :subtitle="plugin.description[language]">
      <template #title>
        <span class="flex items-center gap-3"><TwIcon :src="plugin.icon" size="lg" class="text-primary" />{{ plugin.name[language] }}</span>
      </template>
    </TwPageHeader>
    <div class="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <img
        v-if="plugin.screenshot"
        :src="plugin.screenshot"
        :alt="t('portal.page.screenshot', { name: plugin.name[language] })"
        class="rounded-box border-base-300 max-h-[36rem] w-full border object-cover object-top"
      />
      <TwCard as="section" :class="{ 'lg:col-span-2': !plugin.screenshot }">
        <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <template v-if="plugin.version">
            <dt class="opacity-70">{{ t('portal.page.version') }}</dt>
            <dd>{{ plugin.version }}</dd>
          </template>
          <template v-if="plugin.author">
            <dt class="opacity-70">{{ t('portal.page.author') }}</dt>
            <dd>{{ plugin.author }}</dd>
          </template>
          <dt class="opacity-70">{{ t('portal.page.package') }}</dt>
          <dd>{{ pkg?.name[language] ?? plugin.package }}</dd>
          <dt class="opacity-70">{{ t('portal.page.permissions') }}</dt>
          <dd class="flex flex-wrap gap-1">
            <TwBadge v-for="id in plugin.permissions" :key="id" tone="primary">{{ permission(id) }}</TwBadge>
            <span v-if="!plugin.permissions.length">{{ t('portal.page.nothing') }}</span>
          </dd>
          <dt class="opacity-70">{{ t('portal.page.needs') }}</dt>
          <dd class="flex flex-wrap gap-x-2">
            <RouterLink v-for="other in needs" :key="other.id" class="underline" :to="`/plugins/${other.id}`">{{
              other.name?.[language] ?? other.id
            }}</RouterLink>
            <span v-if="!needs.length">{{ t('portal.page.nothing') }}</span>
          </dd>
        </dl>
        <p class="text-sm opacity-70">{{ t('portal.install.howTo') }}</p>
        <code class="rounded-box bg-base-200 block p-2 text-sm break-all" data-testid="portal-address">{{ installAddress(plugin) }}</code>
        <InstallActions :plugin="plugin" size="md" />
        <p v-if="plugin.source === 'community'" class="text-sm opacity-70">{{ t('portal.page.community') }}</p>
        <div v-if="links.length" class="flex flex-wrap gap-2">
          <TwButton v-for="link in links" :key="link.href" size="sm" variant="outline" :href="link.href">{{ link.label }}</TwButton>
        </div>
      </TwCard>
    </div>
  </article>
</template>
