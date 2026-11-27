<script setup lang="ts">
import type { AlphaTabApi } from '@coderline/alphatab';
import { computed, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch, type ShallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { AppError, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwPageHeader, TwSegmentedControl } from '@/shared/ui';
import { DISPLAYS, LAYOUTS, type Display, type Layout } from './playerSettings';

/**
 * One song from the library, rendered and played by alphaTab. Simple mode: tab and the big play button; pro mode
 * adds notation (or both) and the endless layout. A tap on a bar moves the cursor there (alphaTab's interaction).
 */
const { ctx, display, layout } = defineProps<{ ctx: PluginContext; display: ShallowRef<Display>; layout: ShallowRef<Layout> }>();
const { t } = useI18n();
const route = useRoute();
const library = ctx.services.get('library');
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');

const song = computed(() => library.songs().find((s) => s.id === route.params.id));
const error = shallowRef<AppError>();
const ready = shallowRef(false);
const playing = shallowRef(false);
const sheet = useTemplateRef<HTMLElement>('sheet');
let api: AlphaTabApi | undefined;
let alphaTab: typeof import('@coderline/alphatab') | undefined;

/** Whether the shown track has strings; tab of a flute or a drum kit would be empty, so it shows notation then. */
const stringed = shallowRef(true);
/** Simple mode always shows tab, the page layout. */
const profile = computed(() => {
  const shown = pro.value ? display.value : 'tab';
  return shown === 'tab' && !stringed.value ? DISPLAYS.notes : DISPLAYS[shown];
});
const layoutMode = computed(() => LAYOUTS[pro.value ? layout.value : 'page']);

async function load(): Promise<void> {
  const file = song.value && (await library.file(song.value.id));
  if (!file) {
    throw new AppError('library.missing', 'The song is not in the library');
  }
  const score = await ctx.services
    .get('alphaTab')
    .readScore(file)
    .catch(() => {
      throw new AppError('tab-player.unreadable', `alphaTab cannot read "${file.name}"`, { name: file.name });
    });
  stringed.value = score.tracks[0]?.staves.some((staff) => staff.isStringed) ?? true;
  alphaTab = await import('@coderline/alphatab');
  const base = import.meta.env.BASE_URL;
  api = new alphaTab.AlphaTabApi(sheet.value!, {
    core: { fontDirectory: `${base}font/` },
    display: { staveProfile: profile.value, layoutMode: layoutMode.value },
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
    },
  });
  api.playerReady.on(() => (ready.value = true));
  const { Playing } = alphaTab.synth.PlayerState;
  api.playerStateChanged.on((e) => (playing.value = e.state === Playing));
  api.renderScore(score);
}
onMounted(() =>
  load().catch(
    (e: unknown) =>
      (error.value = e instanceof AppError ? e : new AppError('tab-player.unreadable', String(e), { name: song.value?.fileName ?? '' })),
  ),
);
onBeforeUnmount(() => api?.destroy());

watch([profile, layoutMode], ([staveProfile, mode]) => {
  if (api && alphaTab) {
    api.settings.display.staveProfile = alphaTab.StaveProfile[staveProfile];
    api.settings.display.layoutMode = alphaTab.LayoutMode[mode];
    api.updateSettings();
    api.render();
  }
});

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
        </template>
      </div>
      <!-- alphaTab draws black on paper, in both themes, like a printed sheet. -->
      <div class="overflow-x-auto rounded-box bg-white text-black">
        <div ref="sheet" class="min-h-64" data-testid="tab-player-sheet" />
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
