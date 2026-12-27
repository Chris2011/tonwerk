<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwDialog, TwPageHeader } from '@/shared/ui';
import type { Studio } from './studio';

/** All songs: begin a new one, open, copy or delete one. */
const { ctx, studio } = defineProps<{ ctx: PluginContext; studio: Studio }>();
const { t, d } = useI18n();

interface SavedSong {
  id: string;
  title: string;
  updatedAt: string;
}
const songs = shallowRef<SavedSong[]>();
const hours = shallowRef<number>();

async function run(id: string, params?: unknown): Promise<boolean> {
  try {
    await studio.execute(id, params);
    return true;
  } catch (error) {
    studio.tell(error);
    return false;
  }
}
async function refresh(): Promise<void> {
  try {
    songs.value = await studio.execute<SavedSong[]>('project.list');
  } catch (error) {
    studio.tell(error);
  }
  hours.value = await studio.hoursLeft().catch(() => undefined);
}
onMounted(refresh);

async function show(id: string, params?: unknown): Promise<void> {
  if (await run(id, params)) {
    void ctx.ui.navigate('/studio/song');
  }
}
async function copy(song: SavedSong): Promise<void> {
  await run('project.copy', { id: song.id });
  await refresh();
}

const doomed = shallowRef<SavedSong>();
const confirmOpen = computed({ get: () => !!doomed.value, set: (open) => !open && (doomed.value = undefined) });
async function remove(): Promise<void> {
  const { id } = doomed.value!;
  doomed.value = undefined;
  await run('project.delete', { id });
  await refresh();
}
</script>

<template>
  <section data-testid="studio-songs">
    <TwPageHeader :title="t('studio.songs.title')" :subtitle="t('studio.songs.subtitle')" />
    <TwButton size="lg" variant="primary" data-testid="studio-new" @click="show('project.new', { title: t('studio.newTitle') })">
      {{ t('studio.songs.new') }}
    </TwButton>
    <TwButton v-if="studio.has('templates.open')" size="lg" variant="outline" to="/templates" data-testid="studio-templates">
      {{ t('studio.songs.template') }}
    </TwButton>
    <TwButton v-if="studio.has('snapshots.openFile')" variant="ghost" data-testid="studio-open-file" @click="run('snapshots.openFile')">
      📂 {{ t('studio.songs.openFile') }}
    </TwButton>
    <TwButton
      v-if="studio.has('format-audacity.choose')"
      variant="ghost"
      data-testid="studio-open-audacity"
      @click="run('format-audacity.choose')"
    >
      🎧 {{ t('studio.songs.openAudacity') }}
    </TwButton>
    <ul v-if="songs?.length" class="mt-8 grid gap-3 sm:grid-cols-2" data-testid="studio-list">
      <TwCard v-for="song in songs" :key="song.id" as="li">
        <TwButton variant="bare" class="cursor-pointer text-start" data-testid="studio-open" @click="show('project.open', { id: song.id })">
          <span class="font-display block truncate text-xl font-semibold">{{ song.title }}</span>
          <span class="text-sm opacity-70">{{ t('studio.songs.changed', { date: d(new Date(song.updatedAt)) }) }}</span>
        </TwButton>
        <div class="flex justify-end gap-2">
          <TwButton size="sm" variant="ghost" data-testid="studio-copy" @click="copy(song)">{{ t('studio.songs.copy') }}</TwButton>
          <TwButton size="sm" variant="ghost" data-testid="studio-delete" @click="doomed = song">{{ t('studio.songs.delete') }}</TwButton>
        </div>
      </TwCard>
    </ul>
    <p v-else-if="songs" class="mt-8 opacity-70">{{ t('studio.songs.empty') }}</p>
    <p v-if="hours !== undefined" class="mt-6 text-sm opacity-70">{{ t('studio.songs.room', { hours: Math.floor(hours) }) }}</p>

    <TwDialog v-model:open="confirmOpen" :label="t('studio.songs.deleteTitle')" :close-label="t('studio.songs.cancel')">
      <div class="space-y-4 p-6">
        <h2 class="font-display text-xl font-semibold">{{ t('studio.songs.deleteTitle') }}</h2>
        <p>{{ t('studio.songs.deleteText', { title: doomed?.title ?? '' }) }}</p>
        <div class="flex justify-end gap-2">
          <TwButton @click="doomed = undefined">{{ t('studio.songs.cancel') }}</TwButton>
          <TwButton variant="error" data-testid="studio-delete-confirm" @click="remove">{{ t('studio.songs.delete') }}</TwButton>
        </div>
      </div>
    </TwDialog>
  </section>
</template>
