<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwBadge, TwButton, TwCard, TwInput, TwPageHeader, TwSelect } from '@/shared/ui';
import { findSongs, type FreeSong } from './songs';

/** The free songs: search, by what they are for, and play – which puts a song into the library first. Pro: by language, add without playing. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t, locale } = useI18n();
const library = ctx.services.get('library');
const free = ctx.services.get('freeSongs');
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');

/** So many at once; more on request. */
const PAGE = 24;
const all = shallowRef<FreeSong[]>([]);
watch(free.collections, async () => (all.value = await free.songs()), { immediate: true });
const query = shallowRef('');
const kind = shallowRef('');
const language = shallowRef('');
const shown = shallowRef(PAGE);
const found = computed(() => findSongs(all.value, query.value, { kind: kind.value, language: pro.value ? language.value : '' }));
watch([query, kind, language], () => (shown.value = PAGE));

const kinds = computed(() => [...new Set(all.value.map((song) => song.kind))]);
const kindOptions = computed(() => [
  { value: '', label: t('openscore.allKinds') },
  ...kinds.value.map((value) => ({ value, label: t(`openscore.kinds.${value}`) })),
]);

const names = computed(() => new Intl.DisplayNames([locale.value], { type: 'language' }));
const languageName = (code: string) => names.value.of(code.toLowerCase()) ?? code;
const languages = computed(() => [
  { value: '', label: t('openscore.allLanguages') },
  ...[...new Set(all.value.flatMap((song) => song.languages))]
    .map((value) => ({ value, label: languageName(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale.value)),
]);

const added = computed(() => new Set(library.songs().map((song) => song.fileName)));
/** The song on its way. */
const busy = shallowRef<string>();
async function add(song: FreeSong, play: boolean): Promise<void> {
  busy.value = song.id;
  const result = await ctx.commands.execute<string>('freeSongs.add', { id: song.id });
  busy.value = undefined;
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
    return;
  }
  const parts = library.songs().find((s) => s.id === result.value)?.kinds;
  const opener = play && library.openers().find((o) => !o.kinds || !parts || o.kinds.some((k) => parts.includes(k)));
  if (opener) {
    await ctx.commands.execute('library.openSong', { id: result.value, opener: opener.id });
  } else {
    ctx.ui.toast({ kind: 'success', text: 'openscore.added', params: { title: song.title } });
  }
}
</script>

<template>
  <section data-testid="free-songs">
    <TwButton to="/library" variant="ghost" size="sm" class="mb-4">← {{ t('openscore.back') }}</TwButton>
    <TwPageHeader :title="t('openscore.title')" :subtitle="t('openscore.subtitle')" />
    <div class="mb-3 flex flex-wrap items-center gap-3">
      <TwInput
        v-model="query"
        type="search"
        class="max-w-md grow"
        :placeholder="t('openscore.search')"
        :aria-label="t('openscore.search')"
        data-testid="free-songs-search"
      />
      <TwSelect v-if="kinds.length > 1" v-model="kind" :options="kindOptions" :label="t('openscore.kind')" data-testid="free-songs-kind" />
      <TwSelect v-if="pro" v-model="language" :options="languages" :label="t('openscore.language')" data-testid="free-songs-language" />
    </div>
    <p class="mb-6 text-sm opacity-70" role="status" data-testid="free-songs-count">
      {{ all.length ? t('openscore.count', { n: found.length }, found.length) : t('openscore.loading') }}
    </p>
    <ul class="grid gap-3 sm:grid-cols-2" data-testid="free-songs-list">
      <TwCard v-for="song in found.slice(0, shown)" :key="song.id" as="li">
        <div class="flex items-center gap-3">
          <div class="min-w-0 grow">
            <h2 class="font-display text-lg font-semibold wrap-anywhere">{{ song.title }}</h2>
            <p class="text-sm opacity-70">{{ song.composer }}</p>
            <template v-if="pro">
              <p v-if="song.set" class="text-sm opacity-70">{{ song.set }}</p>
              <p v-if="song.poet" class="text-sm opacity-70">{{ t('openscore.words', { poet: song.poet }) }}</p>
            </template>
            <p v-if="song.credit" class="text-xs opacity-70">{{ song.credit }}</p>
            <p class="mt-1 flex flex-wrap gap-1">
              <TwBadge v-if="kinds.length > 1">{{ t(`openscore.kinds.${song.kind}`) }}</TwBadge>
              <TwBadge v-for="code in song.languages" :key="code">{{ languageName(code) }}</TwBadge>
              <TwBadge v-if="added.has(song.fileName)" tone="success">{{ t('openscore.there') }}</TwBadge>
            </p>
          </div>
          <div class="flex shrink-0 flex-col gap-2">
            <TwButton
              variant="primary"
              :disabled="busy !== undefined"
              :aria-label="t('openscore.playSong', { title: song.title })"
              data-testid="free-songs-play"
              @click="add(song, true)"
              >{{ busy === song.id ? t('openscore.fetching') : t('openscore.play') }}</TwButton
            >
            <TwButton
              v-if="pro && !added.has(song.fileName)"
              size="sm"
              variant="ghost"
              :disabled="busy !== undefined"
              :aria-label="t('openscore.addSong', { title: song.title })"
              data-testid="free-songs-add"
              @click="add(song, false)"
              >{{ t('openscore.addOnly') }}</TwButton
            >
          </div>
        </div>
      </TwCard>
    </ul>
    <TwButton v-if="found.length > shown" class="mt-4" data-testid="free-songs-more" @click="shown += PAGE">{{
      t('openscore.more')
    }}</TwButton>
    <div class="mt-8 text-sm opacity-70">
      <p>{{ t('openscore.credit') }}</p>
      <p v-for="{ id, name, address, terms } in free.collections" :key="id">
        <TwButton variant="bare" class="underline" :href="address" target="_blank" rel="noopener">{{ name }}</TwButton>
        – {{ t(terms) }}
      </p>
    </div>
  </section>
</template>
