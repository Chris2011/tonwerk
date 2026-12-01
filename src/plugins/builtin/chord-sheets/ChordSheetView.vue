<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { AppError, type PluginContext, type Project } from '@/plugin-api';
import { TwAlert, TwBadge, TwPageHeader } from '@/shared/ui';
import { blocks, segments, type ChordTrack } from './sheet';

/**
 * One chord sheet from the library: headings, lyrics with each chord over the syllable it starts on (pieces that wrap
 * on small screens), comments, tab blocks in a fixed-width font. Simple mode shows the capo; pro mode the key too.
 */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');
const theory = ctx.services.get('theory');
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');

const song = shallowRef<Project>();
const error = shallowRef<AppError>();
const track = computed(() => song.value?.tracks.find((t): t is ChordTrack => t.kind === 'chords'));
const sheet = computed(() => blocks(track.value?.lines ?? []));
const key = computed(() => {
  const first = song.value?.keyMap[0];
  return first && theory.chordSymbol({ root: first.tonic, suffix: first.mode === 'minor' ? 'm' : '', spelling: 'flat' });
});

async function load(id: string): Promise<void> {
  song.value = undefined;
  error.value = undefined;
  try {
    const file = await library.file(id);
    if (!file) {
      throw new AppError('library.missing', 'The song is not in the library', { id });
    }
    song.value = await ctx.services.get('formats').read(file);
  } catch (e) {
    error.value = e instanceof AppError ? e : new AppError('format.broken', String(e), { name: id, detail: String(e) });
  }
}
watch(() => String(route.params.id), load, { immediate: true });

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
      <div class="mb-6 flex flex-wrap gap-2">
        <TwBadge v-if="track?.capo" data-testid="chord-sheet-capo">{{ t('chord-sheets.capo', { fret: track.capo }) }}</TwBadge>
        <TwBadge v-if="pro && key" data-testid="chord-sheet-key">{{ t('chord-sheets.key', { key }) }}</TwBadge>
      </div>
      <div class="max-w-3xl text-lg leading-snug" data-testid="chord-sheet-lines">
        <template v-for="(block, i) in sheet" :key="i">
          <pre v-if="block.kind === 'tab'" class="my-2 overflow-x-auto font-mono text-sm leading-tight" data-testid="chord-sheet-tab">{{
            block.lines.join('\n')
          }}</pre>
          <p v-else-if="block.line.chords.length" class="flex flex-wrap items-end" data-testid="chord-sheet-line">
            <span v-for="(piece, j) in segments(block.line)" :key="j" class="inline-flex flex-col">
              <span class="text-primary pe-2 font-semibold" data-testid="chord-sheet-chord">{{ piece.chord ?? '&nbsp;' }}</span>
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
