<script setup lang="ts">
import { useDropZone, useFileDialog } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { showNote, type Instrument, type PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwDialog, TwInput, TwPageHeader, TwSelect } from '@/shared/ui';
import { BUILT_IN, isDrums, type Fonts } from './fonts';
import type { Preset } from './readSoundFont';

/** The sounds of a SoundFont to hear and to take: for the track one comes from, or for a new one. */
const { ctx, fonts } = defineProps<{ ctx: PluginContext; fonts: Fonts }>();
const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const theory = ctx.services.get('theory');
const { engine } = ctx.services.get('audio');

const track = computed(() => ctx.project.get().tracks.find((tr) => tr.id === route.query.track && tr.kind === 'instrument'));

function tell(error: unknown): void {
  const { code = 'soundfonts.notLoaded', params } = error as { code?: string; params?: Record<string, unknown> };
  ctx.ui.toast({ kind: 'error', text: `errors.${code}`, params });
}
async function run(id: string, params: unknown): Promise<boolean> {
  const result = await ctx.commands.execute(id, params);
  if (!result.ok) {
    tell(result.error);
  }
  return result.ok;
}

const options = computed(() => [
  { value: BUILT_IN, label: t('soundfonts.builtIn') },
  ...fonts.files.value.map((f) => ({ value: f.id, label: f.name })),
]);
const chosen = computed({
  get: () => (options.value.some((o) => o.value === route.query.font) ? String(route.query.font) : BUILT_IN),
  set: (font) => void router.replace({ query: { ...route.query, font } }),
});

const presets = shallowRef<Preset[]>();
watch(
  chosen,
  async (font) => {
    presets.value = undefined;
    const found = await fonts.open(font).catch((error) => tell(error));
    if (chosen.value === font) {
      presets.value = found?.presets ?? [];
    }
  },
  { immediate: true },
);
const search = shallowRef('');
const shown = computed(() => {
  const wanted = search.value.trim().toLowerCase();
  const found = presets.value?.filter((p) => p.name.toLowerCase().includes(wanted)) ?? [];
  return [
    { id: 'melodic', title: t('soundfonts.instruments'), presets: found.filter((p) => !isDrums(p)) },
    { id: 'drums', title: t('soundfonts.drums'), presets: found.filter(isDrums) },
  ].filter((group) => group.presets.length);
});
const note = (key: number) => showNote(theory.noteName(key));

// one sound at a time: a chord, or a few drums
let heard: Instrument | undefined;
let asked = 0;
const hush = () => {
  heard?.dispose();
  heard = undefined;
};
/** Bass drum, hi-hat, snare; of a kit that has them elsewhere, what it has. */
async function beatOf(preset: Preset): Promise<number[]> {
  const spans = (await fonts.open(chosen.value)).regions(preset).map((r) => r.keys);
  const usual = [36, 42, 38, 42];
  return usual.every((key) => spans.some(([low, high]) => low <= key && key <= high))
    ? usual
    : [...new Set(spans.map(([low]) => low))].slice(0, 4);
}
async function hear(preset: Preset): Promise<void> {
  const mine = ++asked;
  try {
    await engine.resume();
    const type = fonts.typeOf({ ...preset, font: chosen.value });
    const [low, high] = preset.range;
    const root = Math.min(Math.max(60, low), Math.max(low, high - 7));
    const pitches = isDrums(preset) ? await beatOf(preset) : [root, root + 4, root + 7];
    await type.prepare!(engine.context, pitches);
    if (mine !== asked) {
      return;
    }
    hush();
    heard = type.create(engine.context, engine.master);
    const now = engine.context.currentTime + 0.05;
    pitches.forEach((pitch, i) =>
      heard!.play({ pitch, velocity: 100, time: now + i * (isDrums(preset) ? 0.25 : 0.12), duration: isDrums(preset) ? 0.25 : 1.2 }),
    );
  } catch (error) {
    tell(error);
  }
}
onBeforeUnmount(() => {
  asked++;
  hush();
});

const busy = shallowRef(false);
async function take({ bank, program }: Preset): Promise<void> {
  busy.value = true;
  if (await run('soundfonts.take', { font: chosen.value, bank, program, trackId: track.value?.id })) {
    await ctx.ui.navigate('/studio/song');
  }
  busy.value = false;
}

async function keep(adding: (() => Promise<string>)[]): Promise<void> {
  if (busy.value) {
    return;
  }
  busy.value = true;
  for (const one of adding) {
    try {
      chosen.value = await one();
    } catch (error) {
      tell(error);
    }
  }
  busy.value = false;
}
const add = (files: readonly File[] | FileList | null) => keep(Array.from(files ?? [], (file) => () => fonts.add(file)));
const page = useTemplateRef<HTMLElement>('page');
const { isOverDropZone } = useDropZone(page, { onDrop: (files) => void add(files) });
const picker = useFileDialog({ accept: '.sf2,.sf3,.zip,.sfz', multiple: true, reset: true });
picker.onChange((files) => void add(files));
const folder = useFileDialog({ directory: true, reset: true });
folder.onChange((files) => files?.length && void keep([() => fonts.addFolder(Array.from(files))]));

const removing = shallowRef(false);
async function remove(): Promise<void> {
  removing.value = false;
  await run('soundfonts.remove', { font: chosen.value });
}
</script>

<template>
  <section
    ref="page"
    class="space-y-5 rounded-xl pb-20"
    :class="{ 'outline-2 outline-offset-8 outline-primary outline-dashed': isOverDropZone }"
    data-testid="soundfonts"
  >
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('soundfonts.back') }}</TwButton>
    <TwPageHeader
      :title="t('soundfonts.title')"
      :subtitle="track ? t('soundfonts.forTrack', { name: track.name }) : t('soundfonts.forNew')"
    />
    <div class="flex flex-wrap items-center gap-3">
      <TwSelect v-if="options.length > 1" v-model="chosen" :options="options" :label="t('soundfonts.font')" data-testid="soundfonts-font" />
      <TwInput
        v-model="search"
        type="search"
        class="sm:max-w-xs"
        :placeholder="t('soundfonts.search')"
        :aria-label="t('soundfonts.search')"
        data-testid="soundfonts-search"
      />
      <TwButton variant="primary" data-testid="soundfonts-free" @click="ctx.commands.execute('soundfonts.free', { trackId: track?.id })">{{
        t('soundfonts.free.title')
      }}</TwButton>
      <TwButton variant="outline" :disabled="busy" data-testid="soundfonts-add" @click="picker.open()"
        >＋ {{ t('soundfonts.add') }}</TwButton
      >
      <TwButton variant="ghost" :disabled="busy" :title="t('soundfonts.folderHint')" data-testid="soundfonts-folder" @click="folder.open()"
        >＋ {{ t('soundfonts.folder') }}</TwButton
      >
      <TwButton v-if="chosen !== BUILT_IN" variant="ghost" size="sm" data-testid="soundfonts-remove" @click="removing = true">{{
        t('soundfonts.remove')
      }}</TwButton>
    </div>
    <p class="text-sm opacity-70">{{ t('soundfonts.hint') }}</p>
    <p v-if="!presets" class="opacity-70" role="status">{{ t('soundfonts.loading') }}</p>
    <p v-else-if="!shown.length" class="opacity-70">{{ t('soundfonts.nothing') }}</p>
    <section v-for="group in shown" :key="group.id" class="space-y-2" :data-testid="`soundfonts-${group.id}`">
      <h2 class="font-semibold">{{ group.title }}</h2>
      <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <TwCard v-for="preset in group.presets" :key="`${preset.bank}.${preset.program}`" as="li">
          <div class="flex items-center gap-2">
            <TwButton
              variant="ghost"
              size="sm"
              :aria-label="t('soundfonts.hear', { name: preset.name })"
              data-testid="soundfonts-hear"
              @click="hear(preset)"
              >▶</TwButton
            >
            <span class="min-w-0 flex-1">
              <span class="block truncate">{{ preset.name }}</span>
              <span v-if="pro" class="block text-xs opacity-70" data-testid="soundfonts-details">{{
                t('soundfonts.details', {
                  bank: preset.bank,
                  program: preset.program,
                  from: note(preset.range[0]),
                  to: note(preset.range[1]),
                })
              }}</span>
            </span>
            <TwButton
              variant="outline"
              size="sm"
              :disabled="busy"
              :aria-label="t('soundfonts.takeNamed', { name: preset.name })"
              data-testid="soundfonts-take"
              @click="take(preset)"
              >{{ t('soundfonts.take') }}</TwButton
            >
          </div>
        </TwCard>
      </ul>
    </section>
    <TwDialog v-model:open="removing" :label="t('soundfonts.remove')" :close-label="t('soundfonts.cancel')">
      <div class="space-y-4 p-5">
        <p>{{ t('soundfonts.removeText') }}</p>
        <div class="flex justify-end gap-2">
          <TwButton variant="ghost" @click="removing = false">{{ t('soundfonts.cancel') }}</TwButton>
          <TwButton variant="primary" data-testid="soundfonts-remove-yes" @click="remove">{{ t('soundfonts.remove') }}</TwButton>
        </div>
      </div>
    </TwDialog>
  </section>
</template>
