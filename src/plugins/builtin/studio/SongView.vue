<script setup lang="ts">
import { useDropZone, useFileDialog } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppError } from '@/plugin-api';
import { TwAlert, TwButton, TwInput } from '@/shared/ui';
import ArrangeView from './ArrangeView.vue';
import InstrumentPanel from './InstrumentPanel.vue';
import MicPanel from './MicPanel.vue';
import SongSettings from './SongSettings.vue';
import SongTransportBar from './SongTransportBar.vue';
import TempoPanel from './TempoPanel.vue';
import type { Studio } from './studio';

/** The open song: the red button, play and stop, its tracks. */
const { studio } = defineProps<{ studio: Studio }>();
const { t } = useI18n();

const project = computed(() => studio.project.value);
/**
 * Simple mode, nothing in the song yet: only the red button and "Add …", the rest when asked for or with the first
 * track. Not while the clock stands past the start (after an undo): then "to the start" is needed.
 */
const bare = computed(() => {
  const { tracks, chords } = project.value;
  const atStart = studio.position.value === 0 || studio.state.value !== 'idle';
  return !studio.pro.value && !tracks.length && !chords?.length && !studio.loop.value && atStart;
});
const settingsAsked = shallowRef(false);
const addAsked = shallowRef(false);
const canExport = studio.has('export-audio.open');
const canBeat = studio.has('beat-maker.open');
const canTab = studio.has('notation-editor.new');
const canBand = studio.has('session-players.open');
const canWrite = studio.has('songwriting.open');
const canSimplify = studio.has('songwriting.openSimpler');
const canTranscribe = studio.has('transcribe.open');
const canStems = studio.has('stem-split.open');
const canLoops = studio.has('loops.open');
const canJam = studio.has('clip-launcher.open');
const canTemplate = studio.has('templates.open');
const canMaster = studio.has('mastering.open');
const canMix = studio.has('mixer.open');
const canSnap = studio.has('snapshots.open');
const run = (id: string, params?: unknown) => studio.execute(id, params).catch(studio.tell);
const undo = () =>
  studio
    .execute('edit.undo')
    .catch((error) => (error instanceof AppError && error.code === 'command.disabled' ? undefined : studio.tell(error)));

function rename(event: Event): void {
  const field = event.target as HTMLInputElement;
  const title = field.value.trim();
  if (title && title !== project.value.title) {
    void run('project.rename', { title });
  } else {
    field.value = project.value.title;
  }
}

// audio files: chosen, or dropped anywhere on the song
const picker = useFileDialog({ multiple: true, reset: true });
picker.onChange((files) => void studio.addFiles(Array.from(files ?? [])));
const pick = () => picker.open({ accept: studio.acceptedFiles() });
const page = useTemplateRef<HTMLElement>('page');
const { isOverDropZone } = useDropZone(page, { onDrop: (files) => void studio.addFiles(files ?? []) });

// nothing here to stop it with any more; a recording is kept
onBeforeUnmount(studio.stop);
</script>

<template>
  <section
    ref="page"
    class="space-y-6 rounded-xl pb-20"
    :class="{ 'outline-2 outline-offset-8 outline-primary outline-dashed': isOverDropZone }"
    data-testid="studio-song"
  >
    <div class="flex flex-wrap items-center gap-3">
      <TwButton variant="ghost" size="sm" to="/studio">← {{ t('studio.song.back') }}</TwButton>
      <h1 class="sr-only">{{ project.title }}</h1>
      <TwInput
        :model-value="project.title"
        class="font-display order-last text-xl font-semibold sm:order-none sm:max-w-md sm:min-w-56 sm:flex-1"
        :aria-label="t('studio.song.title')"
        data-testid="studio-title"
        @change="rename"
      />
      <TwButton variant="ghost" size="sm" data-testid="studio-undo" @click="undo">↶ {{ t('studio.song.undo') }}</TwButton>
      <TwButton v-if="canMix && project.tracks.length" variant="ghost" size="sm" data-testid="studio-mixer" @click="run('mixer.open')"
        >🎚 {{ t('studio.song.mixer') }}</TwButton
      >
      <TwButton
        v-if="canMaster && project.tracks.length"
        variant="ghost"
        size="sm"
        data-testid="studio-mastering"
        @click="run('mastering.open')"
        >✨ {{ t('studio.song.mastering') }}</TwButton
      >
      <TwButton
        v-if="canExport && project.tracks.length"
        variant="ghost"
        size="sm"
        data-testid="studio-export"
        @click="run('export-audio.open')"
        >⤓ {{ t('studio.song.export') }}</TwButton
      >
      <TwButton
        v-if="canSimplify && project.tracks.length"
        variant="ghost"
        size="sm"
        data-testid="studio-simpler"
        @click="run('songwriting.openSimpler')"
        >🪶 {{ t('studio.song.simpler') }}</TwButton
      >
      <TwButton v-if="canSnap && !bare" variant="ghost" size="sm" data-testid="studio-snapshots" @click="run('snapshots.open')"
        >📌 {{ t('studio.song.snapshots') }}</TwButton
      >
    </div>

    <SongTransportBar :studio="studio" :bare="bare" @record="run('studio.record')" />
    <TwAlert v-if="project.tracks.length && studio.state.value === 'idle' && !studio.armed.value" icon="🎧">{{
      t('studio.song.headphones')
    }}</TwAlert>
    <div v-if="bare" class="flex justify-center">
      <TwButton
        variant="ghost"
        size="sm"
        :aria-expanded="settingsAsked"
        data-testid="studio-settings-ask"
        @click="settingsAsked = !settingsAsked"
        >{{ t('studio.song.settings') }}</TwButton
      >
    </div>
    <SongSettings v-if="!bare || settingsAsked" :studio="studio" @tempo="run('project.setTempo', { bpm: $event })" />
    <TempoPanel :studio="studio" />
    <MicPanel :studio="studio" />
    <InstrumentPanel :studio="studio" @instrument="run('track.set', { id: studio.armed.value, instrumentId: $event })" />
    <ArrangeView :studio="studio" />
    <div v-if="bare" class="flex justify-center">
      <TwButton variant="outline" :aria-expanded="addAsked" data-testid="studio-add" @click="addAsked = !addAsked"
        >＋ {{ t('studio.song.add') }}</TwButton
      >
    </div>
    <div v-if="!bare || addAsked" class="flex flex-wrap items-center justify-center gap-3 text-sm">
      <TwButton variant="outline" :disabled="studio.state.value !== 'idle'" data-testid="studio-add-file" @click="pick">
        ＋ {{ t('studio.song.addFile') }}
      </TwButton>
      <TwButton
        variant="outline"
        :disabled="studio.state.value !== 'idle'"
        data-testid="studio-add-instrument"
        @click="studio.addInstrumentTrack().catch(studio.tell)"
      >
        ＋ {{ t('studio.song.addInstrument') }}
      </TwButton>
      <TwButton v-if="canBeat" variant="outline" to="/beat-maker?song" data-testid="studio-add-beat"
        >＋ {{ t('studio.song.addBeat') }}</TwButton
      >
      <TwButton v-if="canTab" variant="outline" to="/notation-editor?song" data-testid="studio-add-tab"
        >＋ {{ t('studio.song.addTab') }}</TwButton
      >
      <TwButton
        variant="outline"
        :aria-expanded="studio.chordTools.value"
        data-testid="studio-add-chords"
        @click="studio.chordTools.value = !studio.chordTools.value"
        >＋ {{ t('studio.song.chords') }}</TwButton
      >
      <TwButton v-if="canBand" variant="outline" to="/session-players" data-testid="studio-band">＋ {{ t('studio.song.band') }}</TwButton>
      <TwButton v-if="canWrite" variant="outline" to="/songwriting" data-testid="studio-songwriting"
        >＋ {{ t('studio.song.songwriting') }}</TwButton
      >
      <TwButton v-if="canTranscribe" variant="outline" to="/transcribe" data-testid="studio-transcribe"
        >＋ {{ t('studio.song.transcribe') }}</TwButton
      >
      <TwButton v-if="canStems" variant="outline" to="/stem-split" data-testid="studio-stem-split"
        >＋ {{ t('studio.song.stems') }}</TwButton
      >
      <TwButton v-if="canLoops" variant="outline" to="/loops" data-testid="studio-loops">＋ {{ t('studio.song.loops') }}</TwButton>
      <TwButton v-if="canJam && project.tracks.length" variant="outline" to="/clip-launcher" data-testid="studio-jam"
        >▦ {{ t('studio.song.jam') }}</TwButton
      >
      <TwButton v-if="canTemplate && studio.pro.value" variant="outline" to="/templates" data-testid="studio-add-template"
        >▤ {{ t('studio.song.templates') }}</TwButton
      >
      <span class="opacity-70">{{ t('studio.song.dropHint') }}</span>
    </div>
  </section>
</template>
