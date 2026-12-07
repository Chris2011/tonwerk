<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwIconButton, TwInput, TwPageHeader, TwSelect } from '@/shared/ui';
import { moved, type Setlists } from './setlists';

/** One setlist: its name, its songs in order (move up and down, take out), chord sheets to add, play from any song. */
const { ctx, setlists } = defineProps<{ ctx: PluginContext; setlists: Setlists }>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');

const list = computed(() => setlists.get(String(route.params.id)));
const titleOf = (id: string) => library.songs().find((s) => s.id === id);
/** Only chord sheets can be played on stage. */
const sheets = computed(() => library.songs().filter((s) => s.kinds?.includes('chords')));
const sheetOptions = computed(() => sheets.value.map((s) => ({ value: s.id, label: s.artist ? `${s.title} – ${s.artist}` : s.title })));

const name = shallowRef('');
watch(list, (l) => (name.value = l?.name ?? ''), { immediate: true });
async function run(id: string, params: unknown): Promise<void> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
const rename = () => name.value.trim() !== list.value?.name && void run('setlists.rename', { id: list.value!.id, name: name.value });
const setSongs = (songs: string[]) => void run('setlists.setSongs', { id: list.value!.id, songs });

const picked = shallowRef('');
watch(sheets, (all) => (picked.value ||= all[0]?.id ?? ''), { immediate: true });
const add = () => picked.value && setSongs([...list.value!.songs, picked.value]);
const play = (at: number) => void run('setlists.play', { id: list.value!.id, at });
</script>

<template>
  <section data-testid="setlist">
    <TwButton size="sm" variant="ghost" class="mb-2" to="/setlists" data-testid="setlists-back">← {{ t('setlists.page.all') }}</TwButton>
    <TwPageHeader :title="list?.name ?? t('setlists.page.title')" :subtitle="t('setlists.page.listSubtitle')" />
    <TwAlert v-if="!list" tone="error">{{ t('errors.setlists.missing') }}</TwAlert>
    <template v-else>
      <form class="mb-6 flex max-w-md gap-2" @submit.prevent="rename">
        <TwInput v-model="name" :aria-label="t('setlists.page.name')" data-testid="setlist-rename" @blur="rename" />
        <TwButton type="submit" :disabled="!name.trim() || name.trim() === list.name">{{ t('setlists.page.save') }}</TwButton>
      </form>

      <TwButton variant="primary" class="mb-6" :disabled="!list.songs.length" data-testid="setlist-play" @click="play(0)">
        ▶ {{ t('setlists.page.play') }}
      </TwButton>

      <ol class="mb-6 max-w-2xl space-y-2" data-testid="setlist-songs">
        <li
          v-for="(id, i) in list.songs"
          :key="`${i}-${id}`"
          class="rounded-box border-base-300 bg-base-100 flex items-center gap-2 border p-2"
          data-testid="setlist-song"
        >
          <span class="w-6 text-end text-sm tabular-nums opacity-60">{{ i + 1 }}</span>
          <span class="min-w-0 flex-1 truncate">
            <template v-if="titleOf(id)">
              <span class="font-semibold">{{ titleOf(id)!.title }}</span>
              <span v-if="titleOf(id)!.artist" class="opacity-70"> – {{ titleOf(id)!.artist }}</span>
            </template>
            <span v-else class="italic opacity-60">{{ t('setlists.page.gone') }}</span>
          </span>
          <TwIconButton size="sm" :label="t('setlists.page.playFrom')" :disabled="!titleOf(id)" @click="play(i)">▶</TwIconButton>
          <TwIconButton
            size="sm"
            :label="t('setlists.page.up')"
            :disabled="i === 0"
            data-testid="song-up"
            @click="setSongs(moved(list.songs, i, -1))"
          >
            ↑
          </TwIconButton>
          <TwIconButton
            size="sm"
            :label="t('setlists.page.down')"
            :disabled="i === list.songs.length - 1"
            data-testid="song-down"
            @click="setSongs(moved(list.songs, i, 1))"
          >
            ↓
          </TwIconButton>
          <TwIconButton
            size="sm"
            :label="t('setlists.page.takeOut')"
            data-testid="song-out"
            @click="setSongs(list.songs.filter((_, j) => j !== i))"
          >
            ✕
          </TwIconButton>
        </li>
      </ol>
      <p v-if="!list.songs.length" class="mb-6 opacity-70">{{ t('setlists.page.noSongs') }}</p>

      <div v-if="sheets.length" class="flex flex-wrap items-center gap-2">
        <TwSelect v-model="picked" :options="sheetOptions" :label="t('setlists.page.addLabel')" data-testid="setlist-pick" />
        <TwButton data-testid="setlist-add" @click="add">{{ t('setlists.page.add') }}</TwButton>
      </div>
      <p v-else class="opacity-70">
        {{ t('setlists.page.noSheets') }}
        <TwButton size="sm" variant="ghost" to="/library">{{ t('setlists.page.toLibrary') }}</TwButton>
      </p>
    </template>
  </section>
</template>
