<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppError, type PluginContext, type Project } from '@/plugin-api';
import { TwButton, TwDialog } from '@/shared/ui';

/** The song as a file for another program: simple mode offers the programs, pro mode every writer. */
const open = defineModel<boolean>('open', { required: true });
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const formats = ctx.services.get('formats');
const settings = ctx.services.get('settings');

const writers = computed(() => {
  const all = formats.list().filter((f) => f.write);
  const simple = all.filter((f) => f.saveFor);
  return settings.mode() === 'pro' || !simple.length
    ? all.map((f) => ({ id: f.id, label: t(f.name) }))
    : simple.map((f) => ({ id: f.id, label: t(f.saveFor!) }));
});
async function save(format: string): Promise<void> {
  open.value = false;
  const project = ctx.project.get();
  try {
    const { data, extension } = await formats.write(JSON.parse(JSON.stringify(project)) as Project, format);
    // what file systems refuse in a name
    const name = `${project.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Song'}.${extension}`;
    const url = URL.createObjectURL(data);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    ctx.ui.toast({ kind: 'success', text: 'notation-editor.saved', params: { name } });
  } catch (error) {
    const known = error instanceof AppError ? error : new AppError('unknown', String(error), { detail: String(error) });
    ctx.ui.toast({ kind: 'error', text: `errors.${known.code}`, params: known.params });
  }
}
</script>

<template>
  <TwDialog v-model:open="open" :label="t('notation-editor.saveAs')" :close-label="t('notation-editor.cancel')">
    <div class="space-y-4 p-6">
      <h2 class="font-display text-xl font-semibold">{{ t('notation-editor.saveAs') }}</h2>
      <p class="opacity-70">{{ t('notation-editor.saveAsText') }}</p>
      <div class="flex flex-col gap-2">
        <TwButton v-for="writer in writers" :key="writer.id" :data-testid="`tab-save-${writer.id}`" @click="save(writer.id)">
          {{ writer.label }}
        </TwButton>
      </div>
    </div>
  </TwDialog>
</template>
