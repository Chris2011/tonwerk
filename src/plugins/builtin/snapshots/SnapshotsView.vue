<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwInput, TwPageHeader, TwToggle } from '@/shared/ui';
import type { Snapshot } from './snapshots';

/** The kept states of the open song: keep one, go back to one, delete one – in pro mode also rename them. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t, locale } = useI18n();
const when = (iso: string) => new Date(iso).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' });
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const project = computed(() => ctx.project.get());

const snapshots = shallowRef<Pick<Snapshot, 'id' | 'name' | 'at'>[]>([]);
const name = shallowRef('');
async function load(): Promise<void> {
  const result = await ctx.commands.execute<Pick<Snapshot, 'id' | 'name' | 'at'>[]>('snapshots.list');
  snapshots.value = result.ok ? result.value : [];
}
watch(() => project.value.id, load, { immediate: true });

async function run(id: string, params?: unknown): Promise<boolean> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
  await load();
  return result.ok;
}
async function take(): Promise<void> {
  if (await run('snapshots.take', { name: name.value })) {
    name.value = '';
    ctx.ui.toast({ kind: 'success', text: 'snapshots.taken' });
  }
}
async function restore(snapshot: { id: string; name: string }): Promise<void> {
  if (await run('snapshots.restore', { id: snapshot.id })) {
    ctx.ui.toast({ kind: 'success', text: 'snapshots.restored', params: { name: snapshot.name } });
  }
}
const withSnapshots = shallowRef(false);
const saving = shallowRef(false);
async function save(): Promise<void> {
  saving.value = true;
  try {
    const result = await ctx.commands.execute<{ name: string }>('snapshots.save', { snapshots: pro.value && withSnapshots.value });
    ctx.ui.toast(
      result.ok
        ? { kind: 'success', text: 'snapshots.saved', params: { name: result.value.name } }
        : { kind: 'error', text: `errors.${result.error.code}`, params: result.error.params },
    );
  } finally {
    saving.value = false;
  }
}
const rename = (id: string, event: Event) => run('snapshots.rename', { id, name: (event.target as HTMLInputElement).value });
</script>

<template>
  <section class="space-y-4 pb-20" data-testid="snapshots">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('snapshots.back') }}</TwButton>
    <TwPageHeader :title="t('snapshots.title', { title: project.title })" :subtitle="t('snapshots.subtitle')" />
    <form class="flex flex-wrap items-center gap-2" @submit.prevent="take">
      <TwInput
        v-model="name"
        class="max-w-xs"
        :placeholder="t('snapshots.namePlaceholder')"
        :aria-label="t('snapshots.nameLabel')"
        data-testid="snapshot-name"
      />
      <TwButton type="submit" variant="primary" data-testid="snapshot-take">{{ t('snapshots.take') }}</TwButton>
    </form>
    <p v-if="!snapshots.length" class="opacity-70">{{ t('snapshots.none') }}</p>
    <ul class="space-y-2">
      <TwCard v-for="snapshot in snapshots" :key="snapshot.id" as="li" data-testid="snapshot">
        <div class="flex flex-wrap items-center gap-2">
          <TwInput
            v-if="pro"
            :model-value="snapshot.name"
            class="max-w-xs"
            :aria-label="t('snapshots.renameLabel')"
            data-testid="snapshot-rename"
            @change="rename(snapshot.id, $event)"
          />
          <span v-else class="font-semibold">{{ snapshot.name }}</span>
          <span class="text-sm opacity-70">{{ when(snapshot.at) }}</span>
          <div class="ms-auto flex gap-2">
            <TwButton size="sm" variant="primary" data-testid="snapshot-restore" @click="restore(snapshot)">{{
              t('snapshots.restore')
            }}</TwButton>
            <TwButton size="sm" variant="ghost" data-testid="snapshot-remove" @click="run('snapshots.remove', { id: snapshot.id })">{{
              t('snapshots.remove')
            }}</TwButton>
          </div>
        </div>
      </TwCard>
    </ul>
    <TwCard class="space-y-2" data-testid="snapshots-save">
      <p class="text-sm opacity-80">{{ t('snapshots.saveFileHint') }}</p>
      <div class="flex flex-wrap items-center gap-3">
        <TwButton variant="outline" :disabled="saving" data-testid="snapshots-save-file" @click="save"
          >⤓ {{ t('snapshots.saveFile') }}</TwButton
        >
        <TwToggle v-if="pro" v-model="withSnapshots" :label="t('snapshots.withSnapshots')" data-testid="snapshots-with" />
      </div>
    </TwCard>
  </section>
</template>
