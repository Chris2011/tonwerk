<script setup lang="ts">
import { useDropZone, useFileDialog } from '@vueuse/core';
import { shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import { openArchive } from './archive';

/** A `.tonwerk` file opened as a new song: chosen or dropped here, then open in the studio. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const busy = shallowRef(false);

async function open(files: readonly File[] | FileList | null): Promise<void> {
  const file = files?.[0];
  if (!file || busy.value) {
    return;
  }
  busy.value = true;
  try {
    const id = await openArchive(ctx, file);
    const opened = await ctx.commands.execute('project.open', { id });
    if (!opened.ok) {
      throw opened.error;
    }
    ctx.ui.toast({ kind: 'success', text: 'snapshots.opened', params: { name: file.name } });
    void ctx.ui.navigate('/studio/song');
  } catch (error) {
    const code = (error as { code?: string }).code ?? 'snapshots.notArchive';
    ctx.ui.toast({ kind: 'error', text: `errors.${code}`, params: (error as { params?: Record<string, unknown> }).params });
  } finally {
    busy.value = false;
  }
}
const drop = useTemplateRef('drop');
const { isOverDropZone } = useDropZone(drop, { onDrop: (files) => void open(files) });
const picker = useFileDialog({ accept: '.tonwerk', multiple: false });
picker.onChange((files) => void open(files));
</script>

<template>
  <section ref="drop" class="space-y-4 pb-20" data-testid="snapshots-open">
    <TwButton variant="ghost" size="sm" to="/studio">← {{ t('snapshots.toSongs') }}</TwButton>
    <TwPageHeader :title="t('snapshots.openTitle')" :subtitle="t('snapshots.openSubtitle')" />
    <TwCard :class="{ 'border-primary': isOverDropZone }" class="text-center">
      <p class="opacity-80">{{ t('snapshots.dropHere') }}</p>
      <TwButton variant="primary" class="mt-3" :disabled="busy" data-testid="snapshots-choose-file" @click="picker.open()">{{
        t('snapshots.chooseFile')
      }}</TwButton>
    </TwCard>
  </section>
</template>
