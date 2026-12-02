<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { AppError, type PluginContext, type Project } from '@/plugin-api';
import { TwAlert, TwBadge, TwPageHeader } from '@/shared/ui';
import { easiestCapo, keySpelling, shapeShift, shownChord, type SheetViews, type ViewChange } from './chordView';
import SheetTools from './SheetTools.vue';
import { blocks, segments, type ChordTrack } from './sheet';

/**
 * One chord sheet from the library: headings, lyrics with each chord over the syllable it starts on (pieces that wrap
 * on small screens), comments, tab blocks in a fixed-width font. Above it the tools (transpose, capo, simplify; pro
 * mode: ♯/♭ and the key); the chords are shown as the shapes to play with the chosen capo.
 */
const { ctx, views } = defineProps<{ ctx: PluginContext; views: SheetViews }>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');
const theory = ctx.services.get('theory');
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');

const song = shallowRef<Project>();
const error = shallowRef<AppError>();
const track = computed(() => song.value?.tracks.find((x): x is ChordTrack => x.kind === 'chords'));
const sheet = computed(() => blocks(track.value?.lines ?? []));
const songId = computed(() => String(route.params.id));
const view = computed(() => views.get(songId.value));
const songCapo = computed(() => track.value?.capo ?? 0);
const capo = computed(() => view.value.capo ?? songCapo.value);
const shift = computed(() => shapeShift(view.value, songCapo.value));
/** The song's key as written: from the file, else its first chord. */
const home = computed(() => {
  const first = song.value?.keyMap[0];
  if (first) {
    return { root: first.tonic, minor: first.mode === 'minor' };
  }
  const symbol = theory.parseChord(track.value?.lines.find((l) => l.chords.length)?.chords[0]?.chord ?? '');
  return symbol && { root: symbol.root, minor: theory.triadOf(symbol.suffix) === 'minor' };
});
/** ♯ or ♭ for the key the shapes are in, when the view does not say. */
const auto = computed(() => home.value && keySpelling((home.value.root + shift.value + 12 * 12) % 12, home.value.minor));
const chord = (written: string) => shownChord(written, shift.value, view.value, theory, auto.value);
const suggested = computed(() =>
  easiestCapo(track.value?.lines.flatMap((l) => l.chords.map((c) => c.chord)) ?? [], view.value, songCapo.value, theory),
);
/** The key the song sounds in – moved with the transposition, not with the capo. */
const key = computed(() => {
  const first = song.value?.keyMap[0];
  if (!first) {
    return undefined;
  }
  const root = (first.tonic + view.value.transpose + 12 * 12) % 12;
  const minor = first.mode === 'minor';
  return theory.chordSymbol({ root, suffix: minor ? 'm' : '', spelling: view.value.spelling ?? keySpelling(root, minor) });
});
const change = (next: ViewChange) => void ctx.commands.execute('chord-sheets.setView', { song: songId.value, change: next });

async function load(id: string): Promise<void> {
  song.value = undefined;
  error.value = undefined;
  try {
    const file = await library.file(id);
    if (!file) {
      throw new AppError('library.missing', 'The song is not in the library', { id });
    }
    await views.load(id);
    song.value = await ctx.services.get('formats').read(file);
  } catch (e) {
    error.value = e instanceof AppError ? e : new AppError('format.broken', String(e), { name: id, detail: String(e) });
  }
}
watch(songId, load, { immediate: true });

/** Each kind of line, as data: its classes. */
const LINE_CLASSES = {
  heading: 'font-display mt-6 mb-1 text-lg font-semibold first:mt-0',
  comment: 'italic opacity-70',
  lyrics: '',
  empty: 'h-4',
  tab: '',
} as const;
</script>

<template>
  <section data-testid="chord-sheet">
    <TwPageHeader :title="song?.title ?? ''" :subtitle="song?.artist" />
    <TwAlert v-if="error" tone="error" data-testid="chord-sheet-error">{{ t(`errors.${error.code}`, error.params ?? {}) }}</TwAlert>
    <template v-else-if="song">
      <TwBadge v-if="pro && key" class="mb-4" data-testid="chord-sheet-key">{{ t('chord-sheets.key', { key }) }}</TwBadge>
      <SheetTools :view="view" :capo="capo" :suggested="suggested" :pro="pro" @change="change" />
      <div class="max-w-3xl text-lg leading-snug" data-testid="chord-sheet-lines">
        <template v-for="(block, i) in sheet" :key="i">
          <pre v-if="block.kind === 'tab'" class="my-2 overflow-x-auto font-mono text-sm leading-tight" data-testid="chord-sheet-tab">{{
            block.lines.join('\n')
          }}</pre>
          <p v-else-if="block.line.chords.length" class="flex flex-wrap items-end" data-testid="chord-sheet-line">
            <span v-for="(piece, j) in segments(block.line)" :key="j" class="inline-flex flex-col">
              <span class="text-primary pe-2 font-semibold" data-testid="chord-sheet-chord">{{
                piece.chord ? chord(piece.chord) : '&nbsp;'
              }}</span>
              <span class="whitespace-pre-wrap">{{ piece.text || '&nbsp;' }}</span>
            </span>
          </p>
          <component
            :is="block.line.type === 'heading' ? 'h2' : 'p'"
            v-else
            :class="LINE_CLASSES[block.line.type]"
            class="whitespace-pre-wrap"
            >{{ block.line.text }}</component
          >
        </template>
      </div>
    </template>
  </section>
</template>
