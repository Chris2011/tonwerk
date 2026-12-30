<script setup lang="ts">
import { computed, type Component } from 'vue';
import type { PluginContext, Project } from '@/plugin-api';
import type { PlayedInput } from './adapters';
import DrumLanes from './DrumLanes.vue';
import type { Outcome } from './engine/match';
import type { Target } from './engine/targets';
import { showNote, timelineOf } from '@/plugin-api';
import FallingNotes from './FallingNotes.vue';
import HitFeedback from './HitFeedback.vue';
import MelodyLane, { type SungPoint } from './MelodyLane.vue';
import NoteHighway from './NoteHighway.vue';
import TabScroll from './TabScroll.vue';
import type { View } from './views';

/**
 * One player's part as it comes towards them, by its lane: the note highway or the tab for strings, drum lanes for
 * drums, the melody line for a voice, wind and strings played with the bow, falling notes for keys – and what they
 * play on (screen keys, pads) below while they play.
 */
const { ctx, project, trackId, lane, targets, outcomes, now, sung, shown, controls, report } = defineProps<{
  ctx: PluginContext;
  project: Project;
  trackId: string;
  lane: string;
  targets: readonly Target[];
  outcomes: ReadonlyMap<number, Outcome>;
  now: number;
  sung: readonly SungPoint[];
  shown: View;
  /** The adapter's controls, shown while it runs. */
  controls?: Component;
  report: (input: PlayedInput) => void;
}>();
const theory = ctx.services.get('theory');

/** Lanes of keys: the falling notes, over a keyboard. */
const KEYS = ['piano', 'organ', 'synth'];
/** Stringed lanes get the note highway: the strings of the tab track, else the standard tuning of the lane. */
const strings = computed(() => {
  if (lane !== 'guitar' && lane !== 'bass') {
    return undefined;
  }
  const track = project.tracks.find((tr) => tr.id === trackId);
  const tuning = track?.kind === 'tab' ? track.tuning : (theory.tuningsOf(lane === 'bass' ? 'bass-4' : 'guitar-6')[0]?.strings ?? []);
  return { tuning, names: tuning.map((midi) => showNote(theory.noteName(midi)).replace(/-?\d+$/, '')) };
});
const drums = computed(() => lane === 'drums');
/** A part of one voice – sung, blown, bowed – gets its melody as a line, with the words of a sung one. */
const melody = computed(() => !strings.value && !drums.value && !KEYS.includes(lane));
const lyrics = computed(() => {
  const track = project.tracks.find((tr) => tr.id === trackId);
  if (track?.kind !== 'instrument') {
    return [];
  }
  const timeline = timelineOf(project);
  // the melody is played once, with its first verse
  return (track.lyrics ?? []).filter((l) => !l.verse).map((l) => ({ ...l, time: timeline.ms(l.tick) }));
});
/** The keys shown: the part's range, whole octaves, at least two. */
const range = computed(() => {
  const pitches = targets.flatMap((tg) => (tg.kind === 'note' ? [tg.pitch] : tg.kind === 'chord' ? tg.pitches : []));
  const low = Math.floor(Math.min(60, ...pitches) / 12) * 12;
  const high = Math.max(low + 23, Math.ceil((Math.max(...pitches, 60) + 1) / 12) * 12 - 1);
  return { from: low, to: high };
});
/** The tab only for strings: other parts show their notes coming in its place. */
const view = computed<View>(() => (shown === 'tab' && !strings.value ? 'falling' : shown));
</script>

<template>
  <div>
    <HitFeedback :outcomes="outcomes" class="mb-2" />
    <template v-if="view !== 'score'">
      <NoteHighway
        v-if="strings"
        v-show="view === 'falling'"
        :targets="targets"
        :outcomes="outcomes"
        :now="now"
        :tuning="strings.tuning"
        :names="strings.names"
      />
      <TabScroll
        v-if="strings"
        v-show="view === 'tab'"
        :targets="targets"
        :outcomes="outcomes"
        :now="now"
        :tuning="strings.tuning"
        :names="strings.names"
      />
      <DrumLanes v-if="drums" :targets="targets" :outcomes="outcomes" :now="now" />
      <MelodyLane v-if="melody" :targets="targets" :outcomes="outcomes" :now="now" :lyrics="lyrics" :sung="sung" />
      <FallingNotes
        v-if="!strings && !drums && !melody"
        :targets="targets"
        :outcomes="outcomes"
        :now="now"
        :from="range.from"
        :to="range.to"
      />
    </template>
    <component :is="controls" v-if="controls" :report="report" :from="range.from" :to="range.to" class="mt-1" />
  </div>
</template>
