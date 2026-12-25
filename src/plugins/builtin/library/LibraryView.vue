<script setup lang="ts">
import { useDropZone, useFileDialog } from '@vueuse/core';
import { computed, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppError, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwDialog, TwInput, TwPageHeader, TwTextarea, TwToggle } from '@/shared/ui';
import { addSongs } from './addSongs';
import SongCard from './SongCard.vue';
import { openersFor, type Song, type SongLibrary } from './songLibrary';
import { starterFile, startersFor, type StarterSong } from './starterSongs';
import StarterSongs from './StarterSongs.vue';

const { ctx, library } = defineProps<{ ctx: PluginContext; library: SongLibrary }>();
const { t } = useI18n();
const formats = ctx.services.get('formats');
const settings = ctx.services.get('settings');

const hasStudio = ctx.commands.list().some((c) => c.id === 'studio.openScore');
const query = shallowRef('');
const onlyFavourites = shallowRef(false);
const tagFilter = shallowRef<string>();
/** Every tag in the library, each once, for the filter. */
const allTags = computed(() => [...new Set(library.songs.flatMap((s) => s.tags ?? []))].sort((a, b) => a.localeCompare(b)));
/** Search: title, artist, file name, instruments, tags and the lyrics of chord sheets – every word must be found. */
const songs = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = (song: Song) =>
    [song.title, song.artist, song.fileName, ...song.instruments.map((i) => t(`library.instruments.${i}`)), ...(song.tags ?? []), song.text]
      .join(' ')
      .toLowerCase();
  return library.songs.filter(
    (song) =>
      (!onlyFavourites.value || song.favourite) &&
      (!tagFilter.value || song.tags?.includes(tagFilter.value)) &&
      words.every((word) => text(song).includes(word)),
  );
});
const filtered = computed(() => !!query.value.trim() || onlyFavourites.value || !!tagFilter.value);
const toggleTag = (tag: string) => (tagFilter.value = tagFilter.value === tag ? undefined : tag);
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

const starters = computed(() => startersFor(library.songs, (name) => !!formats.formatFor(name)));
const starting = shallowRef(false);
/** A starter song goes into the library and opens in the first player that shows it. */
async function playStarter(starter: StarterSong): Promise<void> {
  starting.value = true;
  const file = starterFile(starter, t(`library.starters.${starter.id}.title`));
  const added = await ctx.commands.execute<string>('library.add', { file });
  starting.value = false;
  if (!added.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${added.error.code}`, params: added.error.params });
    return;
  }
  const song = library.songs.find((s) => s.id === added.value)!;
  const opener = openersFor(song, library.openers)[0];
  if (opener) {
    open(song, opener.id);
  }
}

/** Which files it opens: a long list, in simple mode only when asked for. */
const formatsAsked = shallowRef(false);
const formatsShown = computed(() => formatsAsked.value || settings.mode() === 'pro');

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
async function run(id: string, params: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const setFavourite = (song: Song, favourite: boolean) => void run('library.setFavourite', { id: song.id, favourite });

/** The tags dialog: a song's tags as one line, separated by commas. */
const tagging = shallowRef<Song>();
const tagsText = shallowRef('');
const tagsOpen = computed({ get: () => !!tagging.value, set: (open) => !open && (tagging.value = undefined) });
function editTags(song: Song): void {
  tagging.value = song;
  tagsText.value = (song.tags ?? []).join(', ');
}
async function saveTags(): Promise<void> {
  const song = tagging.value!;
  tagging.value = undefined;
  await run('library.setTags', { id: song.id, tags: tagsText.value.split(',') });
}
/** Save as: simple mode offers the programs a song is saved for, pro mode every writer. */
const saving = shallowRef<Song>();
const savingOpen = computed({ get: () => !!saving.value, set: (open) => !open && (saving.value = undefined) });
const writers = computed(() => {
  const all = formats.list().filter((f) => f.write);
  const simple = all.filter((f) => f.saveFor);
  return settings.mode() === 'pro' || !simple.length
    ? all.map((f) => ({ id: f.id, label: t(f.name) }))
    : simple.map((f) => ({ id: f.id, label: t(f.saveFor!) }));
});
async function saveAs(format: string): Promise<void> {
  const song = saving.value!;
  saving.value = undefined;
  try {
    const file = await library.saveAs(song.id, format);
    const url = URL.createObjectURL(file);
    Object.assign(document.createElement('a'), { href: url, download: file.name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    ctx.ui.toast({ kind: 'success', text: 'library.page.saved', params: { name: file.name } });
  } catch (error) {
    const known =
      error instanceof AppError ? error : new AppError('format.notWritten', String(error), { name: song.title, detail: String(error) });
    ctx.ui.toast({ kind: 'error', text: `errors.${known.code}`, params: known.params });
  }
}
const open = (song: Song, opener: string) => void ctx.commands.execute('library.openSong', { id: song.id, opener });
</script>

<template>
  <section ref="page" class="relative" data-testid="library">
    <TwPageHeader :title="t('library.page.title')" :subtitle="t('library.page.subtitle')" />
    <div class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
      <TwButton variant="primary" data-testid="library-add" data-tour="library-add" @click="pick">{{ t('library.page.add') }}</TwButton>
      <TwButton v-if="canPaste" data-testid="library-paste" @click="pasting = true">{{ t('library.page.paste') }}</TwButton>
      <TwButton v-for="source in library.sources" :key="source.id" :to="source.to" :data-testid="`library-source-${source.id}`">
        {{ t(source.title) }}
      </TwButton>
      <TwButton v-if="!formatsShown" variant="ghost" size="sm" data-testid="library-which-files" @click="formatsAsked = true">
        {{ t('library.page.whichFiles') }}
      </TwButton>
      <p v-else class="text-sm opacity-70" data-testid="library-formats">{{ t('library.page.dropHint', { formats: formatNames }) }}</p>
    </div>
    <p v-if="!library.songs.length" class="mb-6 opacity-70">{{ t(starters.length ? 'library.page.emptyStart' : 'library.page.empty') }}</p>
    <TwAlert v-if="library.songs.length && !library.openers.length" class="mb-6">{{ t('library.page.noPlayer') }}</TwAlert>
    <TwInput
      v-if="library.songs.length"
      v-model="query"
      type="search"
      class="mb-6 max-w-md"
      :placeholder="t('library.page.search')"
      :aria-label="t('library.page.search')"
      data-testid="library-search"
    />
    <div v-if="library.songs.length" class="mb-6 flex flex-wrap items-center gap-2" data-testid="library-filters">
      <TwToggle v-model="onlyFavourites" :label="t('library.page.onlyFavourites')" data-testid="library-favourites" />
      <TwButton
        v-for="tag in allTags"
        :key="tag"
        size="xs"
        :variant="tagFilter === tag ? 'primary' : 'outline'"
        :aria-pressed="tagFilter === tag"
        data-testid="library-tag"
        @click="toggleTag(tag)"
      >
        #{{ tag }}
      </TwButton>
    </div>
    <ul class="grid gap-3 sm:grid-cols-2" data-testid="library-list" data-tour="library-list">
      <SongCard
        v-for="song in songs"
        :key="song.id"
        :song="song"
        :openers="library.openers"
        :studio="hasStudio"
        @open="open(song, $event)"
        @remove="doomed = song"
        @favourite="setFavourite(song, $event)"
        @edit-tags="editTags(song)"
        @tag="toggleTag"
        @save-as="saving = song"
        @studio="run('library.openInStudio', { id: song.id })"
      />
    </ul>
    <p v-if="library.songs.length && !songs.length && filtered" class="opacity-70">{{ t('library.page.noMatchFilters') }}</p>
    <StarterSongs
      v-if="starters.length && !filtered"
      :class="{ 'mt-8': library.songs.length }"
      :songs="starters"
      :busy="starting"
      @play="playStarter"
    />

    <!-- Over the page, not in its flow, so nothing moves while a file is dragged across. -->
    <div
      v-show="isOverDropZone"
      class="border-primary bg-base-100/90 pointer-events-none absolute inset-0 grid place-items-center rounded-box border-4 border-dashed"
    >
      <p class="font-display text-2xl font-semibold">{{ t('library.page.drop') }}</p>
    </div>

    <TwDialog v-model:open="tagsOpen" :label="t('library.page.tagsTitle')" :close-label="t('library.page.cancelTags')">
      <form class="space-y-4 p-6" @submit.prevent="saveTags">
        <h2 class="font-display text-xl font-semibold">{{ t('library.page.tagsTitle') }}</h2>
        <p class="opacity-70">{{ t('library.page.tagsText', { title: tagging?.title ?? '' }) }}</p>
        <TwInput
          v-model="tagsText"
          :aria-label="t('library.page.tagsTitle')"
          :placeholder="t('library.page.tagsExample')"
          data-testid="song-tags-text"
        />
        <div class="flex justify-end gap-2">
          <TwButton type="button" @click="tagging = undefined">{{ t('library.page.cancelTags') }}</TwButton>
          <TwButton type="submit" variant="primary" data-testid="song-tags-save">{{ t('library.page.saveTags') }}</TwButton>
        </div>
      </form>
    </TwDialog>

    <TwDialog v-model:open="savingOpen" :label="t('library.page.saveAsTitle')" :close-label="t('library.page.cancelSaveAs')">
      <div class="space-y-4 p-6">
        <h2 class="font-display text-xl font-semibold">{{ t('library.page.saveAsTitle') }}</h2>
        <p class="opacity-70">{{ t('library.page.saveAsText', { title: saving?.title ?? '' }) }}</p>
        <div class="flex flex-col gap-2">
          <TwButton v-for="writer in writers" :key="writer.id" :data-testid="`song-save-${writer.id}`" @click="saveAs(writer.id)">
            {{ writer.label }}
          </TwButton>
        </div>
        <div class="flex justify-end">
          <TwButton variant="ghost" @click="saving = undefined">{{ t('library.page.cancelSaveAs') }}</TwButton>
        </div>
      </div>
    </TwDialog>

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
