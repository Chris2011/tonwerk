<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import { chordProject } from './chordSong';
import { grooveProject, songProject } from './songProject';
import type { ChordSong, LearnUnit } from './types';

/**
 * The song or groove a unit ends with, to play along with a backing (in play-along, waiting for each note at first).
 * Nothing for a unit without one, or without the play-along plugin.
 */
const { ctx, id, unit } = defineProps<{
  ctx: PluginContext;
  /** Unique for the unit: play-along keeps the practice settings under it. */
  id: string;
  unit: LearnUnit;
}>();
const { t } = useI18n();
const route = useRoute();

const song = computed(() => {
  const last = unit.exercises.at(-1);
  return last?.type === 'song'
    ? (last as unknown as { title: string; notes: string[]; instrument?: string; anyOctave?: boolean })
    : undefined;
});
/** … or a song of chords. */
const chords = computed(() => {
  const last = unit.exercises.at(-1) as unknown as { type?: string; title: string; song?: ChordSong } | undefined;
  return last?.type === 'play-chords' && last.song ? { title: last.title, song: last.song } : undefined;
});
/** Play-along is a plugin of its own: without it, no button. */
const playAlong = (() => {
  try {
    return ctx.services.get('playAlong');
  } catch {
    return undefined;
  }
})();

function play(): void {
  const formats = ctx.services.get('formats');
  const shared = { wait: true, back: route.fullPath };
  if (chords.value) {
    const title = t(chords.value.title);
    const names = { chords: t('learn-path.song.chordsTrack'), melody: t('learn-path.song.melodyTrack') };
    const { parseNote } = ctx.services.get('theory');
    playAlong!.open({
      ...shared,
      id: `${id}.chords`,
      title,
      project: chordProject(chords.value.song, { title, names }, parseNote, formats),
    });
    return;
  }
  if (!song.value) {
    const groove = unit.groove!;
    const title = t(groove.title);
    playAlong!.open({
      ...shared,
      id: `${id}.groove`,
      title,
      project: grooveProject(groove, { title, name: t('learn-path.song.drumsTrack') }, formats),
    });
    return;
  }
  // a song sung in any octave is sung: its melody goes on a voice track, for play-along's singing
  const { notes, anyOctave } = song.value;
  const instrument = anyOctave ? 'voice' : song.value.instrument;
  const title = t(song.value.title);
  const theory = ctx.services.get('theory');
  const project = songProject(
    notes.map((n) => theory.parseNote(n) ?? 60),
    { title, instrument, names: { melody: t('learn-path.song.melodyTrack'), backing: t('learn-path.song.backingTrack') } },
    formats,
  );
  playAlong!.open({ ...shared, id: `${id}.song`, title, project });
}
</script>

<template>
  <TwButton v-if="playAlong && (song || chords || unit.groove)" data-testid="learn-play-along" @click="play"
    >🎮 {{ t('learn-path.result.playAlong') }}</TwButton
  >
</template>
