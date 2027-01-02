<script setup lang="ts">
import { useFileDialog, useIntervalFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwProgress, TwRange, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import { isAlone, recordingsOf, type Asked, type Written } from './commands';
import type { Ear } from './ear';
import { INSTRUMENTS, type Instrument } from './write';

/** A recording – of the open song, or a file – becomes notes: which instrument it is, one button, and how clearly to hear in pro mode. */
const { ctx, ear } = defineProps<{ ctx: PluginContext; ear: Ear }>();
const { t } = useI18n();
const route = useRoute();
const { files, song } = ctx.services.get('audio');
const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const project = computed(() => ctx.project.get());
const has = (id: string) => ctx.commands.list().some((c) => c.id === id);

const busy = shallowRef(false);
async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
  busy.value = true;
  const result = await ctx.commands.execute<R>(id, params);
  busy.value = false;
  if (result.ok) {
    return result.value;
  }
  if (result.error.code !== 'transcribe.stopped') {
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

const instrument = shallowRef<Instrument>('guitar');
const instruments = computed(() =>
  (Object.keys(INSTRUMENTS) as Instrument[]).map((value) => ({
    value,
    label: `${INSTRUMENTS[value].icon} ${t(`transcribe.instruments.${value}`)}`,
  })),
);
const sensitivity = shallowRef(50);
const shortest = shallowRef(60);
const snap = shallowRef(true);
const beat = shallowRef<boolean>();

const made = shallowRef<Written & { from: string }>();
/** What was written here last, as long as it is there. */
const done = computed(() => (project.value.tracks.some((track) => track.id === made.value?.trackId) ? made.value : undefined));
const instead = computed(() => (done.value?.from === clipId.value ? done.value?.trackId : undefined));
const follows = computed({ get: () => beat.value ?? isAlone(project.value, instead.value), set: (on) => (beat.value = on) });
async function write(): Promise<void> {
  song.stop();
  const from = clipId.value!;
  const params: Asked = { clipId: from, instrument: instrument.value, instead: instead.value };
  if (pro.value) {
    Object.assign(params, { sensitivity: sensitivity.value / 100, shortestMs: shortest.value, snap: snap.value, beat: follows.value });
  }
  const written = await run<Written>('transcribe.clip', params);
  if (written) {
    made.value = { ...written, from };
    await hearOnly(heard.value);
  }
}

// the notes beside the recording, or one of them alone
const HEARD = ['both', 'recording', 'notes'] as const;
const heard = shallowRef<(typeof HEARD)[number]>('both');
const choices = computed(() => HEARD.map((value) => ({ value, label: t(`transcribe.hear.${value}`) })));
async function hearOnly(what: (typeof HEARD)[number]): Promise<void> {
  heard.value = what;
  const recorded = recordings.value.find(({ clip }) => clip.id === done.value?.from)?.track;
  for (const [id, mute] of [
    [recorded?.id, what === 'notes'],
    [done.value?.trackId, what === 'recording'],
  ] as const) {
    const track = project.value.tracks.find((one) => one.id === id);
    if (track && !!track.mute !== mute) {
      await run('track.set', { id, mute });
    }
  }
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
  ear.stop();
  song.stop();
});
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="transcribe">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('transcribe.back') }}</TwButton>
    <TwPageHeader :title="t('transcribe.title')" :subtitle="t('transcribe.subtitle')" />
    <TwCard as="section">
      <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
          <TwSelect
            v-if="clips.length"
            v-model="clipId"
            :options="clips"
            :label="t('transcribe.recording')"
            :disabled="busy"
            data-testid="transcribe-clip"
          />
          <TwButton
            v-if="canOpen"
            :variant="clips.length ? 'outline' : 'primary'"
            :disabled="busy"
            data-testid="transcribe-file"
            @click="picker.open({ accept: files.accept() })"
            >🎧 {{ t('transcribe.file') }}</TwButton
          >
        </div>
        <template v-if="clips.length">
          <div class="flex flex-wrap items-center gap-3">
            <span aria-hidden="true">{{ t('transcribe.instrument') }}</span>
            <TwSelect v-model="instrument" :options="instruments" :label="t('transcribe.instrument')" data-testid="transcribe-instrument" />
          </div>
          <div v-if="pro" class="grid gap-4 sm:grid-cols-2">
            <div>
              <p class="text-sm">{{ t('transcribe.sensitivity') }}: {{ sensitivity }} %</p>
              <TwRange
                v-model="sensitivity"
                :min="0"
                :max="100"
                :step="5"
                :label="t('transcribe.sensitivity')"
                data-testid="transcribe-sensitivity"
              />
              <p class="text-sm opacity-70">{{ t('transcribe.sensitivityHint') }}</p>
            </div>
            <div>
              <p class="text-sm">{{ t('transcribe.shortest') }}: {{ shortest }} ms</p>
              <TwRange
                v-model="shortest"
                :min="20"
                :max="300"
                :step="10"
                :label="t('transcribe.shortest')"
                data-testid="transcribe-shortest"
              />
            </div>
            <TwToggle v-model="snap" :label="t('transcribe.snap')" data-testid="transcribe-snap" />
            <TwToggle v-model="follows" :label="t('transcribe.beat')" data-testid="transcribe-beat" />
          </div>
          <div v-if="ear.progress.value !== undefined" class="space-y-2" role="status" data-testid="transcribe-progress">
            <p>{{ t('transcribe.listening', { percent: Math.round(ear.progress.value * 100) }) }}</p>
            <TwProgress :value="ear.progress.value" :max="1" :label="t('transcribe.progress')" />
            <TwButton size="sm" variant="ghost" data-testid="transcribe-stop" @click="ear.stop">{{ t('transcribe.stop') }}</TwButton>
          </div>
          <TwButton v-else variant="primary" :disabled="busy" data-testid="transcribe-make" @click="write"
            >🎼 {{ t(instead ? 'transcribe.again' : 'transcribe.make') }}</TwButton
          >
          <p class="text-sm opacity-70">{{ t('transcribe.hint') }}</p>
        </template>
      </div>
    </TwCard>
    <TwAlert v-if="done" data-testid="transcribe-done">
      <div class="space-y-3">
        <p>{{ t('transcribe.done', { count: done.notes }, done.notes) }}</p>
        <p v-if="done.left">{{ t('transcribe.left', { count: done.left }, done.left) }}</p>
        <p v-if="!done.steady">{{ t('transcribe.noBeat') }}</p>
        <div class="flex flex-wrap items-center gap-3">
          <TwButton :variant="sounds ? 'default' : 'outline'" :disabled="busy" data-testid="transcribe-play" @click="listen">{{
            sounds ? `■ ${t('transcribe.silence')}` : `▶ ${t('transcribe.listen')}`
          }}</TwButton>
          <TwSegmentedControl
            :model-value="heard"
            :options="choices"
            :label="t('transcribe.hear.label')"
            test-id-prefix="transcribe-hear"
            @update:model-value="hearOnly"
          />
          <TwButton
            v-if="has('notation-editor.open')"
            variant="primary"
            :disabled="busy"
            data-testid="transcribe-open"
            @click="run('notation-editor.open', { clipId: done.clipId })"
            >✎ {{ t('transcribe.correct') }}</TwButton
          >
        </div>
      </div>
    </TwAlert>
  </section>
</template>
