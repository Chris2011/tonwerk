<script setup lang="ts">
import { useDropZone, useFileDialog } from '@vueuse/core';
import { computed, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwDialog, TwInput, TwPageHeader, TwTextarea } from '@/shared/ui';
import { addSongs } from './addSongs';
import SongCard from './SongCard.vue';
import type { Song, SongLibrary } from './songLibrary';

const { ctx, library } = defineProps<{ ctx: PluginContext; library: SongLibrary }>();
const { t } = useI18n();
const formats = ctx.services.get('formats');

const query = shallowRef('');
const songs = computed(() => {
  const q = query.value.trim().toLowerCase();
  const text = (song: Song) =>
    [song.title, song.artist, song.fileName, ...song.instruments.map((i) => t(`library.instruments.${i}`))].join(' ').toLowerCase();
  return library.songs.filter((song) => !q || text(song).includes(q));
});
const formatNames = computed(() =>
  [
    ...new Set(
      formats
        .list()
        .filter((f) => f.read)
        .map((f) => t(f.name)),
    ),
  ].join(', '),
);

const add = (files: readonly File[] | FileList | null) => addSongs(ctx, library, Array.from(files ?? []));

const picker = useFileDialog({ multiple: true, reset: true });
picker.onChange((files) => void add(files));
const pick = () => picker.open({ accept: formats.accept() });

// Pasted text (a chord sheet from a website or a chat) goes in as a text file – when a plugin reads text files.
const canPaste = computed(() => !!formats.formatFor('pasted.txt'));
const pasting = shallowRef(false);
const pasted = shallowRef('');
async function addPasted() {
  pasting.value = false;
  await add([new File([pasted.value], `${t('library.page.pastedFile')}.txt`, { type: 'text/plain' })]);
  pasted.value = '';
}

const page = useTemplateRef<HTMLElement>('page');
const { isOverDropZone } = useDropZone(page, { onDrop: (files) => void add(files) });

const doomed = shallowRef<Song>();
const confirmOpen = computed({ get: () => !!doomed.value, set: (open) => !open && (doomed.value = undefined) });
async function remove() {
  const song = doomed.value!;
  doomed.value = undefined;
  const result = await ctx.commands.execute('library.remove', { id: song.id });
  ctx.ui.toast(
    result.ok
      ? { kind: 'success', text: 'library.page.removed', params: { title: song.title } }
      : { kind: 'error', text: `errors.${result.error.code}`, params: result.error.params },
  );
}
const open = (song: Song, opener: string) => void ctx.commands.execute('library.openSong', { id: song.id, opener });
</script>

<template>
  <section ref="page" class="relative" data-testid="library">
    <TwPageHeader :title="t('library.page.title')" :subtitle="t('library.page.subtitle')" />
    <div class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
      <TwButton variant="primary" data-testid="library-add" data-tour="library-add" @click="pick">{{ t('library.page.add') }}</TwButton>
      <TwButton v-if="canPaste" data-testid="library-paste" @click="pasting = true">{{ t('library.page.paste') }}</TwButton>
      <p class="text-sm opacity-70">{{ t('library.page.dropHint', { formats: formatNames }) }}</p>
    </div>
    <TwAlert v-if="library.songs.length && !library.openers.length" class="mb-6">{{ t('library.page.noPlayer') }}</TwAlert>
    <TwInput
      v-if="library.songs.length"
      v-model="query"
      type="search"
      class="mb-6 max-w-md"
      :placeholder="t('library.page.search')"
      :aria-label="t('library.page.search')"
    />
    <ul class="grid gap-3 sm:grid-cols-2" data-testid="library-list" data-tour="library-list">
      <SongCard
        v-for="song in songs"
        :key="song.id"
        :song="song"
        :openers="library.openers"
        @open="open(song, $event)"
        @remove="doomed = song"
      />
    </ul>
    <p v-if="!library.songs.length" class="opacity-70">{{ t('library.page.empty') }}</p>
    <p v-else-if="!songs.length" class="opacity-70">{{ t('library.page.noMatch', { query }) }}</p>

    <!-- Over the page, not in its flow, so nothing moves while a file is dragged across. -->
    <div
      v-show="isOverDropZone"
      class="border-primary bg-base-100/90 pointer-events-none absolute inset-0 grid place-items-center rounded-box border-4 border-dashed"
    >
      <p class="font-display text-2xl font-semibold">{{ t('library.page.drop') }}</p>
    </div>

    <TwDialog v-model:open="pasting" :label="t('library.page.pasteTitle')" :close-label="t('library.page.cancelPaste')">
      <div class="space-y-4 p-6">
        <h2 class="font-display text-xl font-semibold">{{ t('library.page.pasteTitle') }}</h2>
        <p class="opacity-70">{{ t('library.page.pasteText') }}</p>
        <TwTextarea
          v-model="pasted"
          :rows="10"
          class="font-mono text-sm"
          :aria-label="t('library.page.pasteTitle')"
          data-testid="library-paste-text"
        />
        <div class="flex justify-end gap-2">
          <TwButton @click="pasting = false">{{ t('library.page.cancelPaste') }}</TwButton>
          <TwButton variant="primary" :disabled="!pasted.trim()" data-testid="library-paste-add" @click="addPasted">
            {{ t('library.page.pasteAdd') }}
          </TwButton>
        </div>
      </div>
    </TwDialog>

    <TwDialog
      v-model:open="confirmOpen"
      :label="t('library.page.confirmTitle', { title: doomed?.title })"
      :close-label="t('library.page.cancel')"
    >
      <div class="space-y-4 p-6">
        <h2 class="font-display text-xl font-semibold">{{ t('library.page.confirmTitle', { title: doomed?.title }) }}</h2>
        <p class="opacity-70">{{ t('library.page.confirmText') }}</p>
        <div class="flex justify-end gap-2">
          <TwButton @click="confirmOpen = false">{{ t('library.page.cancel') }}</TwButton>
          <TwButton variant="error" data-testid="song-delete-confirm" @click="remove">{{ t('library.page.confirm') }}</TwButton>
        </div>
      </div>
    </TwDialog>
  </section>
</template>
