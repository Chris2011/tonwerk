<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import { computed, onUnmounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { chordsToText, showNote, timelineOf, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSegmentedControl, TwSelect, TwTextarea } from '@/shared/ui';
import { COLOURS, type Colour } from './harmony';
import { MOODS, type Mood } from './places';
import { howOf, LENGTHS, tunesOf, type ChordsAsked, type TuneAsked } from './tracks';
import { VOICES, type Voice } from './tune';

/** Words become a tune, a tune gets chords: each with one button, and another go as often as you like. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');
const pro = computed(() => settings.mode() === 'pro');
const { song } = ctx.services.get('audio');
const project = computed(() => ctx.project.get());

const busy = shallowRef(false);
async function run<R>(id: string, params?: unknown): Promise<R | undefined> {
  busy.value = true;
  const result = await ctx.commands.execute<R>(id, params);
  busy.value = false;
  if (result.ok) {
    return result.value;
  }
  ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  return undefined;
}

// words → tune
const made = computed(() => howOf(project.value));
const typed = shallowRef<string>();
const words = computed({ get: () => typed.value ?? made.value?.words ?? '', set: (value) => (typed.value = value) });
const again = computed(() => made.value?.words === words.value);
const left = shallowRef<string[]>([]);
const mood = shallowRef<Mood>(made.value?.mood ?? 'calm');
const voice = shallowRef<Voice>(made.value?.voice ?? 'middle');
const moods = computed(() => MOODS.map((value) => ({ value, label: t(`songwriting.moods.${value}`) })));
const voices = computed(() => (Object.keys(VOICES) as Voice[]).map((value) => ({ value, label: t(`songwriting.voices.${value}`) })));
async function writeTune(): Promise<void> {
  const asked: TuneAsked = { words: words.value, mood: mood.value, voice: voice.value };
  const done = await run<{ left: string[]; kept: boolean }>('songwriting.tune', asked);
  left.value = done?.left ?? [];
  if (done?.kept) {
    ctx.ui.toast({ kind: 'info', text: 'songwriting.kept' });
  }
}

// tune → chords
const tunes = computed(() => tunesOf(project.value));
const chosen = shallowRef<string>();
const trackId = computed({
  get: () => (tunes.value.some((track) => track.id === chosen.value) ? chosen.value! : (tunes.value[0]?.id ?? '')),
  set: (id) => (chosen.value = id),
});
const each = shallowRef('1');
const lengths = computed(() => LENGTHS.map((n) => ({ value: String(n), label: t(`songwriting.lengths.${n === 0.5 ? 'half' : n}`) })));
const colour = shallowRef<Colour>('plain');
const colours = computed(() => COLOURS.map((value) => ({ value, label: t(`songwriting.colours.${value}`) })));
const chords = computed(() => {
  const bars = chordsToText(project.value.chords ?? [], timelineOf(project.value)).split('|');
  // a chord that goes on is named again: % is for those who write them
  bars.forEach((bar, i) => i && bar.trim() === '%' && (bars[i] = bars[i - 1]!));
  return bars.map((bar) => bar.trim().replace(/\S+/g, showNote)).join(' | ');
});
function findChords(): Promise<unknown> {
  const asked: ChordsAsked = {
    trackId: trackId.value,
    each: Number(each.value),
    colour: colour.value,
    other: !!project.value.chords?.length,
  };
  return run('songwriting.chords', asked);
}

const sounds = shallowRef(song.playing);
useIntervalFn(() => (sounds.value = song.playing), 100);
async function listen(): Promise<void> {
  if (song.playing) {
    await run('song.stop');
    return;
  }
  song.seek(0);
  await run('song.play', {});
}
onUnmounted(() => song.stop());
</script>

<template>
  <section class="space-y-5 pb-20" data-testid="songwriting">
    <TwButton variant="ghost" size="sm" to="/studio/song">← {{ t('songwriting.back') }}</TwButton>
    <TwPageHeader :title="t('songwriting.title', { title: project.title })" :subtitle="t('songwriting.subtitle')" />
    <div v-if="project.tracks.length" class="flex flex-wrap gap-3">
      <TwButton size="lg" :variant="sounds ? 'default' : 'primary'" :disabled="busy" data-testid="songwriting-play" @click="listen">{{
        sounds ? `■ ${t('songwriting.stop')}` : `▶ ${t('songwriting.listen')}`
      }}</TwButton>
      <TwButton variant="ghost" size="sm" :disabled="busy" data-testid="songwriting-undo" @click="run('edit.undo')"
        >↶ {{ t('songwriting.undo') }}</TwButton
      >
    </div>

    <TwCard as="section">
      <form class="space-y-4" @submit.prevent="writeTune">
        <h2 class="font-display text-xl font-semibold">🎤 {{ t('songwriting.words.title') }}</h2>
        <TwTextarea
          v-model="words"
          :rows="8"
          :aria-label="t('songwriting.words.label')"
          :placeholder="t('songwriting.words.placeholder')"
          data-testid="songwriting-words"
        />
        <p class="text-sm opacity-70">{{ t(pro ? 'songwriting.words.hintPro' : 'songwriting.words.hint') }}</p>
        <div class="flex flex-wrap gap-3">
          <TwSegmentedControl v-model="mood" :options="moods" :label="t('songwriting.mood')" test-id-prefix="songwriting-mood" />
          <TwSegmentedControl
            v-if="pro"
            v-model="voice"
            :options="voices"
            :label="t('songwriting.voice')"
            test-id-prefix="songwriting-voice"
          />
        </div>
        <TwButton type="submit" variant="primary" :disabled="busy || !words.trim()" data-testid="songwriting-tune"
          >🎵 {{ t(again ? 'songwriting.words.again' : 'songwriting.words.write') }}</TwButton
        >
        <TwAlert v-if="left.length" data-testid="songwriting-left">{{ t('songwriting.left', { lines: left.join(' / ') }) }}</TwAlert>
      </form>
    </TwCard>

    <TwCard as="section">
      <div class="space-y-4">
        <h2 class="font-display text-xl font-semibold">🪄 {{ t('songwriting.chords.title') }}</h2>
        <p class="text-sm opacity-70">{{ t(tunes.length ? 'songwriting.chords.hint' : 'songwriting.chords.none') }}</p>
        <template v-if="tunes.length">
          <div v-if="pro || tunes.length > 1" class="flex flex-wrap items-center gap-3">
            <TwSelect
              v-if="tunes.length > 1"
              v-model="trackId"
              :options="tunes.map((track) => ({ value: track.id, label: track.name }))"
              :label="t('songwriting.chords.track')"
              data-testid="songwriting-track"
            />
            <template v-if="pro">
              <TwSegmentedControl
                v-model="each"
                :options="lengths"
                :label="t('songwriting.chords.each')"
                test-id-prefix="songwriting-each"
              />
              <TwSegmentedControl
                v-model="colour"
                :options="colours"
                :label="t('songwriting.chords.colour')"
                test-id-prefix="songwriting-colour"
              />
            </template>
          </div>
          <TwButton variant="primary" :disabled="busy" data-testid="songwriting-chords" @click="findChords"
            >🪄 {{ t(chords ? 'songwriting.chords.other' : 'songwriting.chords.find') }}</TwButton
          >
        </template>
        <p v-if="chords" class="font-mono text-sm" data-testid="songwriting-found">{{ chords }}</p>
      </div>
    </TwCard>
  </section>
</template>
