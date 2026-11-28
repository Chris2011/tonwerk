<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwCard, TwInput, TwPageHeader } from '@/shared/ui';

const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const query = shallowRef('');

const terms = computed(() => {
  const q = query.value.trim().toLowerCase();
  return ctx.glossary
    .all()
    .map((entry) => ({ id: entry.id, title: ctx.i18n.t(entry.title), text: ctx.i18n.t(entry.text) }))
    .filter((term) => !q || `${term.title} ${term.text}`.toLowerCase().includes(q))
    .sort((a, b) => a.title.localeCompare(b.title));
});
</script>

<template>
  <section>
    <TwPageHeader :title="t('glossary.page.title')" :subtitle="t('glossary.page.subtitle')" />
    <TwInput
      v-model="query"
      type="search"
      class="mb-6 max-w-md"
      :placeholder="t('glossary.page.search')"
      :aria-label="t('glossary.page.search')"
    />
    <ul class="grid gap-3 sm:grid-cols-2" data-testid="glossary-list">
      <TwCard v-for="term in terms" :key="term.id" as="li">
        <h2 class="font-display text-lg font-semibold">{{ term.title }}</h2>
        <p class="opacity-70">{{ term.text }}</p>
      </TwCard>
    </ul>
    <p v-if="!terms.length" class="opacity-70">{{ t('glossary.page.empty') }}</p>
  </section>
</template>
