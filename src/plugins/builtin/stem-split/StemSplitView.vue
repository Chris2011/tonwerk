<script setup lang="ts">
import { useFileDialog, useIntervalFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwProgress, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import { recordingsOf, type Asked, type Part } from './commands';
import { MODEL_BYTES, type Model } from './model';
import { STEMS, type Stem } from './split';
import type { Splitter } from './splitter';

/** A recording – of the open song, or a file – is taken apart into tracks; the model for it is fetched first, once. */
const { ctx, splitter, model } = defineProps<{ ctx: PluginContext; splitter: Splitter; model: Model }>();
const { t } = useI18n();
const route = useRoute();
const { files, song } = ctx.services.get('audio');
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const project = computed(() => ctx.project.get());
const has = (id: string) => ctx.commands.list().some((c) => c.id === id);
void model.look();
const size = Math.round(MODEL_BYTES / 1e6);

const busy = shallowRef(false);
async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
  busy.value = true;
  const result = await ctx.commands.execute<R>(id, params);
  busy.value = false;
  if (result.ok) {
    return result.value;
  }
  if (result.error.code !== 'stem-split.stopped') {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  }
  return undefined;
}

const recordings = computed(() => recordingsOf(project.value));
const asked = shallowRef(String(route.query.clip ?? ''));
const clipId = computed({
  get: () => recordings.value.find(({ clip }) => clip.id === asked.value)?.clip.id ?? recordings.value[0]?.clip.id,
  set: (id) => (asked.value = id ?? ''),
});
const clips = computed(() =>
  recordings.value.map(({ track, clip }, i, all) => {
    const nth = all.slice(0, i + 1).filter((r) => r.track === track).length;
    return { value: clip.id, label: nth > 1 ? `${track.name} (${nth})` : track.name };
  }),
);

// a file: into the open song when that is empty, else into a new one
const canOpen = has('studio.addFile');
const picker = useFileDialog({ multiple: false, reset: true });
picker.onChange(async (chosen) => {
  const file = chosen?.[0];
  if (!file) {
    return;
  }
  if (project.value.tracks.length) {
    await run('project.new', { title: file.name.replace(/\.[^.]+$/, '') });
  }
  asked.value = (await run<string>('studio.addFile', { file })) ?? '';
});

// simple mode: all four, or the vocals and the music; pro mode: any of them
const WAYS = ['all', 'vocals'] as const;
const way = shallowRef<(typeof WAYS)[number]>('all');
const ways = computed(() => WAYS.map((value) => ({ value, label: t(`stem-split.ways.${value}`) })));
const chosen = shallowRef<readonly Stem[]>(STEMS);
const rest = shallowRef(true);
const choose = (stem: Stem, on: boolean) => (chosen.value = STEMS.filter((s) => (s === stem ? on : chosen.value.includes(s))));

const made = shallowRef<Part[]>([]);
/** The tracks made last, as long as they are there. */
const done = computed(() => made.value.filter(({ trackId }) => project.value.tracks.some((track) => track.id === trackId)));
const nameOf = ({ trackId }: Part) => project.value.tracks.find((track) => track.id === trackId)?.name ?? '';
/** Drums and a voice with its band have no notes worth writing. */
const notable = computed(() => done.value.filter(({ stems }) => stems.length === 1 && stems[0] !== 'drums'));
async function split(): Promise<void> {
  song.stop();
  const params: Asked = { clipId: clipId.value! };
  if (pro.value) {
    Object.assign(params, { stems: chosen.value, rest: rest.value });
  } else if (way.value === 'vocals') {
    params.stems = ['vocals'];
  }
  made.value = (await run<Part[]>('stem-split.split', params)) ?? made.value;
}

const sounds = shallowRef(song.playing);
useIntervalFn(() => (sounds.value = song.playing), 100);
async function listen(): Promise<void> {
  if (song.playing) {
    song.stop();
    return;
  }
  song.seek(0);
  await run('song.play', {});
}
onUnmounted(() => {
  splitter.stop();
  model.stop();
  song.stop();
});
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="stem-split">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('stem-split.back') }}</TwButton>
    <TwPageHeader :title="t('stem-split.title')" :subtitle="t('stem-split.subtitle')" />
    <TwCard v-if="model.there.value === false" as="section" data-testid="stem-split-model">
      <div class="space-y-4">
        <p>{{ t('stem-split.model.why', { size }) }}</p>
        <p class="text-sm opacity-70">{{ t('stem-split.model.from') }}</p>
        <div v-if="model.loading.value !== undefined" class="space-y-2" role="status">
          <p>{{ t('stem-split.model.loading', { percent: Math.round(model.loading.value * 100) }) }}</p>
          <TwProgress :value="model.loading.value" :max="1" :label="t('stem-split.model.progress')" />
          <TwButton size="sm" variant="ghost" data-testid="stem-split-model-stop" @click="model.stop">{{ t('stem-split.stop') }}</TwButton>
        </div>
        <TwButton v-else variant="primary" :disabled="busy" data-testid="stem-split-fetch" @click="run('stem-split.fetchModel')"
          >⬇ {{ t('stem-split.model.get') }} ({{ size }} MB)</TwButton
        >
      </div>
    </TwCard>
    <TwCard v-else-if="model.there.value" as="section">
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <TwSelect
            v-if="clips.length"
            v-model="clipId"
            :options="clips"
            :label="t('stem-split.recording')"
            :disabled="busy"
            data-testid="stem-split-clip"
          />
          <TwButton
            v-if="canOpen"
            :variant="clips.length ? 'outline' : 'primary'"
            :disabled="busy"
            data-testid="stem-split-file"
            @click="picker.open({ accept: files.accept() })"
            >🎧 {{ t('stem-split.file') }}</TwButton
          >
        </div>
        <template v-if="clips.length">
          <fieldset v-if="pro" class="space-y-2">
            <legend class="text-sm">{{ t('stem-split.own') }}</legend>
            <div class="flex flex-wrap gap-4">
              <TwToggle
                v-for="stem in STEMS"
                :key="stem"
                :model-value="chosen.includes(stem)"
                :label="t(`stem-split.stems.${stem}`)"
                :data-testid="`stem-split-stem-${stem}`"
                @update:model-value="choose(stem, $event)"
              />
            </div>
            <TwToggle v-if="chosen.length < STEMS.length" v-model="rest" :label="t('stem-split.keepRest')" data-testid="stem-split-rest" />
          </fieldset>
          <div v-else>
            <TwSegmentedControl v-model="way" :options="ways" :label="t('stem-split.what')" test-id-prefix="stem-split-way" />
          </div>
          <div v-if="splitter.progress.value !== undefined" class="space-y-2" role="status" data-testid="stem-split-progress">
            <p>{{ t('stem-split.splitting', { percent: Math.round(splitter.progress.value * 100) }) }}</p>
            <TwProgress :value="splitter.progress.value" :max="1" :label="t('stem-split.progress')" />
            <TwButton size="sm" variant="ghost" data-testid="stem-split-stop" @click="splitter.stop">{{ t('stem-split.stop') }}</TwButton>
          </div>
          <TwButton v-else variant="primary" :disabled="busy || (pro && !chosen.length)" data-testid="stem-split-make" @click="split">{{
            t('stem-split.make')
          }}</TwButton>
          <p class="text-sm opacity-70">{{ t('stem-split.hint') }}</p>
        </template>
      </div>
    </TwCard>
    <TwAlert v-if="done.length" data-testid="stem-split-done">
      <div class="space-y-3">
        <p>{{ t('stem-split.done', { count: done.length }, done.length) }}</p>
        <ul class="list-inside list-disc">
          <li v-for="part in done" :key="part.trackId">{{ nameOf(part) }}</li>
        </ul>
        <div class="flex flex-wrap items-center gap-3">
          <TwButton :variant="sounds ? 'default' : 'outline'" :disabled="busy" data-testid="stem-split-play" @click="listen">{{
            sounds ? `■ ${t('stem-split.silence')}` : `▶ ${t('stem-split.listen')}`
          }}</TwButton>
          <TwButton variant="primary" to="/studio/song" data-testid="stem-split-studio">{{ t('stem-split.toStudio') }}</TwButton>
          <template v-if="has('transcribe.open')">
            <TwButton
              v-for="part in notable"
              :key="part.clipId"
              variant="outline"
              :disabled="busy"
              :data-testid="`stem-split-notes-${part.stems[0]}`"
              @click="run('transcribe.open', { clipId: part.clipId })"
              >🎼 {{ t('stem-split.notes', { what: t(`stem-split.stems.${part.stems[0]}`) }) }}</TwButton
            >
          </template>
        </div>
      </div>
    </TwAlert>
    <TwButton
      v-if="model.there.value"
      size="sm"
      variant="ghost"
      :disabled="busy"
      data-testid="stem-split-remove"
      @click="run('stem-split.removeModel')"
      >{{ t('stem-split.model.remove') }} ({{ size }} MB)</TwButton
    >
  </section>
</template>
