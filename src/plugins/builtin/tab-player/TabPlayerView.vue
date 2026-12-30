<script setup lang="ts">
import type { AlphaTabApi, model } from '@coderline/alphatab';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { AppError, gmFamily, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwSegmentedControl, TwToggle } from '@/shared/ui';
import { DISPLAYS, LAYOUTS, type Display, type Layout } from './playerSettings';
import type { TrackMixer, TrackState } from './trackMixer';
import TrackList, { type TrackRow } from './TrackList.vue';
import PracticeBar from './PracticeBar.vue';
import { usePractice } from './usePractice';
import SheetLabels from './SheetLabels.vue';
import { sheetLabels, type LookupLike, type SheetLabel } from './sheetLabels';
import { fretRange, soundingNotes, type NowPlaying, type PlayerPanel } from './playerPanels';
import type { PlayerStateSource } from './playerState';
import { printSheet } from './printSheet';
import { sheetToPng } from './sheetImage';

/**
 * One song from the library, rendered and played by alphaTab. Simple mode: tab and the big play button; pro mode
 * adds notation (or both), the endless layout, the practice tools and the track list. A tap on a bar moves the cursor there (alphaTab's
 * interaction). The track settings come from the mixer and are mirrored to alphaTab whenever they change.
 * Line names (notation and tab strings) and note names on tab, laid over the sheet, help reading; both are switches.
 */
const { ctx, display, layout, mixer, lineNames, noteNames, player } = defineProps<{
  ctx: PluginContext;
  display: ShallowRef<Display>;
  layout: ShallowRef<Layout>;
  mixer: TrackMixer;
  lineNames: ShallowRef<boolean>;
  noteNames: ShallowRef<boolean>;
  panels: readonly PlayerPanel[];
  player: PlayerStateSource;
}>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

const songId = computed(() => String(route.params.id));
const song = computed(() => library.songs().find((s) => s.id === songId.value));
const error = shallowRef<AppError>();
const ready = shallowRef(false);
const playing = shallowRef(false);
const sheet = useTemplateRef<HTMLElement>('sheet');
let api: AlphaTabApi | undefined;
const practice = usePractice();
let alphaTab: typeof import('@coderline/alphatab') | undefined;
const score = shallowRef<model.Score>();
const states = computed(() => mixer.tracks(songId.value) ?? []);
const visible = computed(() => (score.value?.tracks ?? []).filter((_, i) => !states.value[i]?.hidden));

/** Whether every shown track has strings; tab of a flute or a drum kit would be empty, so alphaTab picks per track then. */
// alphaTab gives drum staves strings too: they are no strings to show
const onStrings = (staff: model.Staff) => staff.isStringed && !staff.isPercussion;
const stringed = computed(() => visible.value.every((track) => track.staves.some(onStrings)));
/** Simple mode always shows tab, the page layout. */
const profile = computed(() => {
  const shown = pro.value ? display.value : 'tab';
  return shown === 'tab' && !stringed.value ? 'Default' : DISPLAYS[shown];
});
const layoutMode = computed(() => LAYOUTS[pro.value ? layout.value : 'page']);

/** The first shown stringed staff, for the panels (the fretboard …): its tuning, its fret range, its notes now. */
const stringedStaff = computed(() => visible.value.flatMap((track) => track.staves).find(onStrings));
const now = shallowRef<NowPlaying>();
watch(stringedStaff, (staff) => (now.value = staff && { tuning: staff.tuning, frets: fretRange(staff), notes: [] }), { immediate: true });

/** Room between the bracket and the staff for the line names (alphaTab's default is 3). */
const accoladePadding = () => (lineNames.value ? 16 : 3);
const labels = shallowRef<SheetLabel[]>([]);
function placeLabels(): void {
  const lookup = api?.renderer.boundsLookup;
  labels.value = lookup
    ? sheetLabels(lookup as unknown as LookupLike, profile.value, { lines: lineNames.value, notes: noteNames.value })
    : [];
}

async function load(): Promise<void> {
  const file = song.value && (await library.file(song.value.id));
  if (!file) {
    throw new AppError('library.missing', 'The song is not in the library');
  }
  // alphaTab reads the file itself where it can (Guitar Pro, MusicXML …); other songs (MIDI) go through our model.
  const alphaTabService = ctx.services.get('alphaTab');
  const read = await alphaTabService
    .readScore(file)
    .catch(async () => alphaTabService.projectToSheet(await ctx.services.get('formats').read(file), 'played'))
    .catch(() => {
      throw new AppError('tab-player.unreadable', `Tonwerk cannot show "${file.name}"`, { name: file.name });
    });
  await mixer.load(songId.value, read.tracks.length);
  score.value = read;
  alphaTab = await import('@coderline/alphatab');
  const base = import.meta.env.BASE_URL;
  api = new alphaTab.AlphaTabApi(sheet.value!, {
    core: { fontDirectory: `${base}font/`, includeNoteBounds: true },
    display: {
      staveProfile: profile.value,
      layoutMode: layoutMode.value,
      accoladeBarPaddingRight: accoladePadding(),
      // a second voice in a grey one can read
      resources: { secondaryGlyphColor: '#595959' },
    },
    // Title and artist are in the page header already.
    notation: {
      elements: new Map([
        ['ScoreTitle', false],
        ['ScoreArtist', false],
      ]),
    },
    player: {
      playerMode: 'EnabledSynthesizer',
      soundFont: `${base}soundfont/sonivox.sf3`,
      enableCursor: true,
      enableUserInteraction: true,
      // off until it plays: alphaTab would scroll to the cursor on loading, past the play button
      scrollMode: 'Off',
    },
  });
  practice.attach(api);
  api.postRenderFinished.on(placeLabels);
  api.activeBeatsChanged.on(({ activeBeats }) => {
    if (now.value && stringedStaff.value) {
      now.value = { ...now.value, notes: soundingNotes(activeBeats, stringedStaff.value) };
    }
  });
  api.playerReady.on(() => {
    ready.value = true;
    applyMix();
  });
  const { Playing } = alphaTab.synth.PlayerState;
  const { Off, Continuous } = alphaTab.ScrollMode;
  api.playerStateChanged.on((e) => {
    playing.value = e.state === Playing;
    if (playing.value && api!.settings.player.scrollMode === Off) {
      api!.settings.player.scrollMode = Continuous;
      api!.updateSettings();
    }
  });
  rendered = visibleKey.value;
  api.renderScore(
    read,
    visible.value.map((track) => track.index),
  );
}

/** Which tracks alphaTab shows now, so it renders again only when that changes (not for mute or volume). */
let rendered = '';
const visibleKey = computed(() => visible.value.map((track) => track.index).join());
function applyMix(): void {
  const tracks = score.value?.tracks;
  if (!api || !tracks) {
    return;
  }
  if (rendered !== visibleKey.value) {
    rendered = visibleKey.value;
    api.renderTracks(visible.value);
  }
  states.value.forEach((state, i) => {
    const track = [tracks[i]!];
    api!.changeTrackMute(track, state.muted);
    api!.changeTrackSolo(track, state.solo);
    api!.changeTrackVolume(track, state.volume);
  });
}
watch(states, applyMix);

const rows = computed<TrackRow[]>(() =>
  (score.value?.tracks ?? []).map((track, i) => ({
    name: track.name.replace(/\s+/g, ' ').trim(),
    family: track.staves.some((staff) => staff.isPercussion) ? 'drums' : gmFamily(track.playbackInfo.program),
    state: states.value[i]!,
  })),
);
async function change(track: number, patch: Partial<TrackState>): Promise<void> {
  const result = await ctx.commands.execute('tab-player.setTrack', { song: songId.value, track, change: patch });
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
}
/** What is shown, on paper: the same tracks, tab or notes – always as pages. */
const printing = shallowRef(false);
async function print(): Promise<void> {
  printing.value = true;
  try {
    await printSheet(score.value!, visible.value, {
      title: song.value?.title ?? score.value!.title,
      artist: song.value?.artist,
      staveProfile: profile.value,
    });
  } catch {
    ctx.ui.toast({ kind: 'error', text: 'errors.tab-player.print' });
  }
  printing.value = false;
}
onMounted(() =>
  load().catch(
    (e: unknown) =>
      (error.value = e instanceof AppError ? e : new AppError('tab-player.unreadable', String(e), { name: song.value?.fileName ?? '' })),
  ),
);
// what programs and the AI assistant read through `tab-player.state` and `tab-player.screenshot` while this page is open
const detach = player.attach({
  state() {
    const masterBars = score.value?.masterBars ?? [];
    const tick = api?.tickPosition ?? 0;
    return {
      open: true,
      song: { id: songId.value, title: song.value?.title ?? '', artist: song.value?.artist },
      ready: ready.value,
      playing: playing.value,
      position: { bar: Math.max(1, masterBars.filter((bar) => bar.start <= tick).length), seconds: (api?.timePosition ?? 0) / 1000 },
      speed: practice.speed.value,
      loop: practice.loop.value === 'on' ? practice.bars.value : undefined,
      countIn: practice.countIn.value,
      metronome: practice.metronome.value,
      tracks: rows.value.map((row, index) => ({ index, name: row.name, ...row.state })),
    };
  },
  async capture() {
    if (!ready.value || !sheet.value) {
      throw new AppError('tab-player.notReady', 'The song is still loading');
    }
    const image = await sheetToPng(sheet.value, `${import.meta.env.BASE_URL}font/Bravura.woff2`);
    return { name: `${song.value?.title ?? 'sheet'}.png`, image };
  },
});
onBeforeUnmount(() => {
  detach();
  api?.destroy();
});

watch([profile, layoutMode, () => lineNames.value], ([staveProfile, mode]) => {
  if (api && alphaTab) {
    api.settings.display.staveProfile = alphaTab.StaveProfile[staveProfile];
    api.settings.display.layoutMode = alphaTab.LayoutMode[mode];
    api.settings.display.accoladeBarPaddingRight = accoladePadding();
    api.updateSettings();
    api.render();
  }
});
watch(() => noteNames.value, placeLabels);

const PLAY = {
  true: { icon: '⏸', label: 'tab-player.pause' },
  false: { icon: '▶', label: 'tab-player.play' },
} as const;
const play = computed(() => PLAY[`${playing.value}`]);
const displayOptions = computed(() =>
  (Object.keys(DISPLAYS) as Display[]).map((value) => ({ value, label: t(`tab-player.display.${value}`) })),
);
const layoutOptions = computed(() =>
  (Object.keys(LAYOUTS) as Layout[]).map((value) => ({ value, label: t(`tab-player.layout.${value}`) })),
);
</script>

<template>
  <section data-testid="tab-player">
    <TwPageHeader :title="song?.title ?? t('tab-player.name')" :subtitle="song?.artist" />
    <TwAlert v-if="error" tone="error" class="mb-6" data-testid="tab-player-error">
      {{ t(`errors.${error.code}`, error.params ?? {}) }}
    </TwAlert>
    <template v-else>
      <div class="mb-4 flex flex-wrap items-center gap-3">
        <TwButton variant="primary" size="lg" class="min-w-36" :disabled="!ready" data-testid="tab-player-play" @click="api?.playPause()">
          {{ play.icon }} {{ t(ready ? play.label : 'tab-player.loading') }}
        </TwButton>
        <TwButton
          variant="ghost"
          :disabled="!score || printing"
          :title="t('tab-player.printHint')"
          data-testid="tab-player-print"
          @click="print"
        >
          🖨 {{ t('tab-player.print') }}
        </TwButton>
        <template v-if="pro">
          <TwSegmentedControl
            v-model="display.value"
            :options="displayOptions"
            :label="t('tab-player.display.label')"
            test-id-prefix="display"
          />
          <TwSegmentedControl
            v-model="layout.value"
            :options="layoutOptions"
            :label="t('tab-player.layout.label')"
            test-id-prefix="layout"
          />
          <TwToggle v-model="lineNames.value" :label="t('tab-player.names.lines')" data-testid="line-names" />
          <TwToggle v-model="noteNames.value" :label="t('tab-player.names.notes')" data-testid="note-names" />
        </template>
      </div>
      <PracticeBar v-if="pro" :practice="practice" class="mb-4" />
      <TrackList v-if="pro && rows.length" :tracks="rows" class="mb-4" @change="change" />
      <!-- alphaTab draws black on paper, in both themes, like a printed sheet. `isolate` keeps its cursor layer
           (z-index 1000) inside the sheet, under the panels. -->
      <div class="isolate overflow-x-auto rounded-box bg-white text-black">
        <div class="relative">
          <div ref="sheet" class="min-h-64" data-testid="tab-player-sheet" />
          <SheetLabels :labels="labels" />
        </div>
      </div>
      <!-- Panels of other plugins (the fretboard …) stay in view while the sheet scrolls. -->
      <div v-if="now && panels.length" class="sticky bottom-0 z-10 space-y-2 bg-base-100 py-2" data-testid="player-panels">
        <component :is="panel.component" v-for="panel in panels" :key="panel.id" v-bind="panel.props" :now="now" />
      </div>
    </template>
  </section>
</template>

<style scoped>
/* alphaTab's cursor and selection are plain elements it leaves to the page to style. */
:deep(.at-cursor-bar) {
  background: color-mix(in oklab, var(--color-primary) 15%, transparent);
}
:deep(.at-cursor-beat) {
  background: var(--color-primary);
}
:deep(.at-selection div) {
  background: color-mix(in oklab, var(--color-primary) 20%, transparent);
}
:deep(.at-highlight *) {
  fill: var(--color-primary);
  stroke: var(--color-primary);
}
</style>
