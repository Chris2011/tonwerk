<script setup lang="ts">
import { useDropZone, useFileDialog } from '@vueuse/core';
import { computed, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwProgress } from '@/shared/ui';
import type { Opener } from './opener';

/** An Audacity project chosen or dropped here, how far it is, and what of it was left out. */
const { ctx, opener } = defineProps<{ ctx: PluginContext; opener: Opener }>();
const { t } = useI18n();
const { reading, outcome } = opener;
const percent = computed(() => Math.round((reading.value?.done ?? 0) * 100));

async function open(files: readonly File[] | FileList | null): Promise<void> {
  const file = files?.[0];
  if (!file || reading.value) {
    return;
  }
  const result = await ctx.commands.execute('format-audacity.open', { file });
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const drop = useTemplateRef('drop');
const { isOverDropZone } = useDropZone(drop, { onDrop: (files) => void open(files) });
const picker = useFileDialog({ accept: '.aup3,.aup4', multiple: false, reset: true });
picker.onChange((files) => void open(files));
</script>

<template>
  <section ref="drop" class="max-w-3xl space-y-4 pb-20" data-testid="audacity-open">
    <TwPageHeader :title="t('format-audacity.title')" :subtitle="t('format-audacity.subtitle')" />
    <TwCard v-if="reading">
      <p role="status">{{ t('format-audacity.reading', { name: reading.name }) }}</p>
      <TwProgress class="mt-3" :value="percent" :max="100" :label="t('format-audacity.progress')" />
    </TwCard>
    <template v-else>
      <TwAlert v-if="outcome" tone="info" icon="ℹ️" data-testid="audacity-left-out">
        <p class="font-semibold">{{ t('format-audacity.opened', { name: outcome.name }) }}</p>
        <p>{{ t('format-audacity.leftOut') }}</p>
        <ul class="list-disc ps-5">
          <li v-for="what in outcome.leftOut" :key="what">{{ t(`format-audacity.without.${what}`) }}</li>
        </ul>
        <template #actions>
          <TwButton variant="primary" :to="outcome.to" data-testid="audacity-go">{{ t('format-audacity.go') }}</TwButton>
        </template>
      </TwAlert>
      <TwCard :class="{ 'border-primary': isOverDropZone }" class="text-center">
        <p class="opacity-80">{{ t('format-audacity.drop') }}</p>
        <TwButton class="mt-3" :variant="outcome ? 'default' : 'primary'" data-testid="audacity-choose" @click="picker.open()">
          {{ t('format-audacity.choose') }}
        </TwButton>
      </TwCard>
    </template>
  </section>
</template>
