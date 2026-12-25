<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { AppError, printPage, showNote, type PluginContext, type Project } from '@/plugin-api';
import { TwAlert, TwBadge, TwButton, TwDialog, TwPageHeader, TwTextarea } from '@/shared/ui';
import { easiestCapo, keySpelling, shapeShift, shownChord, songSeconds, type SheetViews, type ViewChange } from './chordView';
import SheetTools from './SheetTools.vue';
import { useAutoscroll } from './useAutoscroll';
import { useStage } from './useStage';
import { blocks, segments, type ChordTrack } from './sheet';

/**
 * One chord sheet from the library: headings, lyrics with each chord over the syllable it starts on (pieces that wrap
 * on small screens), comments, tab blocks in a fixed-width font. Above it the tools (transpose, capo, simplify; pro
 * mode: ♯/♭ and the key); the chords are shown as the shapes to play with the chosen capo. Stage mode makes the text
 * large and hides the tools; the pedal turns pages. With the chord library on,
 * the song's chords stand as diagrams at the top and a tap on a chord shows its shapes.
 */
const { ctx, views } = defineProps<{ ctx: PluginContext; views: SheetViews }>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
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
/** The chord library's diagrams – none when it is switched off. */
const shapes = (() => {
  try {
    return ctx.services.get('chordLibrary').shapes;
  } catch {
    return undefined;
  }
})();
/** The song's chords as shown, each once, in the order they come. */
const songChords = computed(() => [...new Set(track.value?.lines.flatMap((l) => l.chords.map((c) => chord(c.chord))) ?? [])]);
const picked = shallowRef<string>();
const dialogOpen = computed({ get: () => !!picked.value, set: (open) => !open && (picked.value = undefined) });
/** Autoscroll: the estimated length at the song's tempo, sped up or slowed down by the view's speed. */
const seconds = computed(() => songSeconds(track.value?.lines ?? [], song.value?.tempoMap[0]?.bpm) / (view.value.speed / 100));
const autoscroll = useAutoscroll(seconds);
watch(songId, autoscroll.stop);
/** The button's look and words per state, so its size stays. */
const SCROLL = {
  true: { icon: '⏸', label: 'chord-sheets.scroll.pause' },
  false: { icon: '▶', label: 'chord-sheets.scroll.play' },
} as const;
/** Stage mode, in the address (`?stage=1`) so a setlist can open a song in it: large text, the tools out of the way,
 * the screen kept on, the pedal turns pages. */
const stage = computed(() => route.query.stage === '1');
const setStage = (on: boolean) => void router.replace({ query: { ...route.query, stage: on ? '1' : undefined } });
/** The setlist this song is played from (`?setlist=<id>&at=<index>`) – none without the setlists plugin. */
const setlists = (() => {
  try {
    return ctx.services.get('setlists');
  } catch {
    return undefined;
  }
})();
const place = computed(() => {
  const list = route.query.setlist;
  return typeof list === 'string' ? setlists?.place(list, Number(route.query.at)) : undefined;
});
const titleOf = (id?: string) => (id ? library.songs().find((s) => s.id === id)?.title : undefined);
const goTo = (index: number) => {
  const address = place.value && setlists?.playAddress(place.value.list.id, index);
  if (address) {
    void router.push(address);
  }
};
const stageSongs = computed(() => ({
  next: place.value?.next ? () => goTo(place.value!.index + 1) : undefined,
  previous: place.value?.previous ? () => goTo(place.value!.index - 1) : undefined,
}));
const { screenKeptOn } = useStage(stage, () => setStage(false), stageSongs);
// a new song starts at its top
watch(songId, () => window.scrollTo({ top: 0 }));
/** Text size per mode, full class names. */
const LINES = { true: 'text-2xl leading-relaxed sm:text-3xl', false: 'max-w-3xl text-lg leading-snug' } as const;
const TABS = { true: 'text-lg', false: 'text-sm' } as const;
const NOTE_SIZES = { true: 'text-xl', false: '' } as const;
/** The player's own note on the song: shown above the sheet, written in place. */
const writing = shallowRef(false);
const noteText = shallowRef('');
function writeNote(): void {
  noteText.value = view.value.note ?? '';
  writing.value = true;
}
function saveNote(): void {
  writing.value = false;
  change({ note: noteText.value });
}
watch(songId, () => (writing.value = false));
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
const print = () => printPage([song.value?.title, song.value?.artist].filter(Boolean).join(' - '));

/** Each kind of line, as data: its classes. */
const LINE_CLASSES = {
  heading: 'font-display break-after-avoid mt-6 mb-1 text-[1.1em] font-semibold first:mt-0',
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
      <div class="mb-4 flex min-h-8 flex-wrap items-center gap-3 print:hidden">
        <TwButton size="sm" :variant="stage ? 'primary' : 'outline'" data-testid="stage" :aria-pressed="stage" @click="setStage(!stage)">
          🎤 {{ t(stage ? 'chord-sheets.stage.leave' : 'chord-sheets.stage.enter') }}
        </TwButton>
        <span v-if="stage" class="text-sm opacity-70" data-testid="stage-hint">
          {{ t('chord-sheets.stage.hint') }}<template v-if="screenKeptOn"> · {{ t('chord-sheets.stage.awake') }}</template>
        </span>
        <TwButton v-if="!stage && !writing" size="sm" variant="ghost" data-testid="note-edit" @click="writeNote">
          📝 {{ t(view.note ? 'chord-sheets.note.edit' : 'chord-sheets.note.add') }}
        </TwButton>
        <TwButton
          v-if="!stage"
          size="sm"
          variant="ghost"
          :title="t('chord-sheets.printHint')"
          data-testid="chord-sheet-print"
          @click="print"
        >
          🖨 {{ t('chord-sheets.print') }}
        </TwButton>
        <TwBadge v-if="place" tone="primary" data-testid="setlist-place">
          {{ t('chord-sheets.setlist.place', { list: place.list.name, n: place.index + 1, of: place.list.songs.length }) }}
        </TwBadge>
        <TwBadge v-else-if="pro && key" data-testid="chord-sheet-key">{{ t('chord-sheets.key', { key: showNote(key) }) }}</TwBadge>
      </div>
      <!-- the shapes on paper are those for this capo -->
      <p v-if="capo" class="mb-4 hidden font-semibold print:block" data-testid="print-capo">
        {{ t('chord-sheets.capo.fret', { fret: capo }) }}
      </p>
      <form v-if="writing" class="mb-6 max-w-3xl space-y-2 print:hidden" @submit.prevent="saveNote">
        <TwTextarea
          v-model="noteText"
          :rows="3"
          :maxlength="1000"
          :aria-label="t('chord-sheets.note.label')"
          :placeholder="t('chord-sheets.note.example')"
          data-testid="note-text"
        />
        <div class="flex gap-2">
          <TwButton type="submit" size="sm" variant="primary" data-testid="note-save">{{ t('chord-sheets.note.save') }}</TwButton>
          <TwButton type="button" size="sm" variant="ghost" @click="writing = false">{{ t('chord-sheets.close') }}</TwButton>
        </div>
      </form>
      <p
        v-else-if="view.note"
        class="rounded-box border-warning/40 bg-warning/10 mb-6 max-w-3xl border p-3 whitespace-pre-wrap"
        :class="NOTE_SIZES[`${stage}`]"
        data-testid="sheet-note"
      >
        📝 {{ view.note }}
      </p>
      <SheetTools v-if="!stage" class="print:hidden" :view="view" :capo="capo" :suggested="suggested" :pro="pro" @change="change" />
      <ul
        v-if="!stage && shapes && songChords.length"
        class="mb-6 flex flex-wrap gap-2"
        :aria-label="t('chord-sheets.songChords')"
        data-testid="song-chords"
      >
        <li v-for="name in songChords" :key="name" class="w-16 sm:w-20">
          <TwButton variant="bare" class="flex w-full flex-col items-center" @click="picked = name">
            <span class="font-semibold">{{ showNote(name) }}</span>
            <component :is="shapes" :chord="name" :limit="1" />
          </TwButton>
        </li>
      </ul>
      <div :class="LINES[`${stage}`]" data-testid="chord-sheet-lines">
        <template v-for="(block, i) in sheet" :key="i">
          <pre
            v-if="block.kind === 'tab'"
            class="my-2 overflow-x-auto font-mono leading-tight"
            :class="TABS[`${stage}`]"
            data-testid="chord-sheet-tab"
            >{{ block.lines.join('\n') }}</pre>
          <p v-else-if="block.line.chords.length" class="flex break-inside-avoid flex-wrap items-end" data-testid="chord-sheet-line">
            <span v-for="(piece, j) in segments(block.line)" :key="j" class="inline-flex flex-col">
              <TwButton
                v-if="piece.chord && shapes"
                variant="bare"
                class="text-primary pe-2 text-start font-semibold hover:underline"
                data-testid="chord-sheet-chord"
                @click="picked = chord(piece.chord)"
                >{{ showNote(chord(piece.chord)) }}</TwButton
              >
              <span v-else class="text-primary pe-2 font-semibold" data-testid="chord-sheet-chord">{{
                piece.chord ? showNote(chord(piece.chord)) : '&nbsp;'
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
      <nav
        v-if="place"
        class="mt-10 mb-24 flex flex-wrap gap-3 print:hidden"
        :aria-label="t('chord-sheets.setlist.nav')"
        data-testid="setlist-nav"
      >
        <TwButton v-if="place.previous" data-testid="setlist-previous" @click="goTo(place.index - 1)">
          ← {{ titleOf(place.previous) ?? t('chord-sheets.setlist.previous') }}
        </TwButton>
        <TwButton v-if="place.next" variant="primary" class="ms-auto" data-testid="setlist-next" @click="goTo(place.index + 1)">
          {{ t('chord-sheets.setlist.next', { title: titleOf(place.next) ?? '' }) }} →
        </TwButton>
        <span v-else class="ms-auto opacity-70" data-testid="setlist-end">{{ t('chord-sheets.setlist.end') }}</span>
      </nav>
      <div class="fixed bottom-20 left-3 z-20 sm:bottom-4 sm:left-4 print:hidden">
        <TwButton
          variant="primary"
          class="min-w-36 shadow-lg"
          data-autoscroll
          data-testid="autoscroll"
          :aria-pressed="autoscroll.playing.value"
          @click="autoscroll.toggle"
        >
          <span aria-hidden="true">{{ SCROLL[`${autoscroll.playing.value}`].icon }}</span>
          {{ t(SCROLL[`${autoscroll.playing.value}`].label) }}
        </TwButton>
      </div>
      <TwDialog v-if="shapes" v-model:open="dialogOpen" :label="showNote(picked ?? '')" :close-label="t('chord-sheets.close')">
        <div class="space-y-4 p-6" data-testid="chord-dialog">
          <h2 class="font-display text-2xl font-semibold">{{ showNote(picked ?? '') }}</h2>
          <component :is="shapes" v-if="picked" :chord="picked" :limit="3" />
          <div class="flex justify-end gap-2">
            <TwButton :to="`/chord-library/${encodeURIComponent(picked ?? '')}`" data-testid="chord-dialog-library">
              {{ t('chord-sheets.allShapes') }}
            </TwButton>
            <TwButton variant="primary" @click="picked = undefined">{{ t('chord-sheets.close') }}</TwButton>
          </div>
        </div>
      </TwDialog>
    </template>
  </section>
</template>
