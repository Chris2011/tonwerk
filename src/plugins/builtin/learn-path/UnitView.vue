<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { XP_PER_EXERCISE } from './progress';
import { grooveProject, songProject } from './songProject';
import UnitPlayer from './UnitPlayer.vue';

/**
 * A written unit of a path: played by the unit player; at the end the points and the streak – and, for a unit that
 * ends with a song, the song to play along with a backing (in play-along, waiting for each note at first).
 */
const { learner, ctx } = defineProps<{ learner: Learner; ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();

const path = computed(() => registry.paths.find((p) => p.id === route.params.path));
const unit = computed(() => path.value?.units.find((u) => u.id === route.params.unit));
const finished = shallowRef(false);
/** The unit's last exercise, if it is a song: what play-along can play. */
const song = computed(() => {
  const last = unit.value?.exercises.at(-1);
  return last?.type === 'song'
    ? (last as unknown as { title: string; notes: string[]; instrument?: string; anyOctave?: boolean })
    : undefined;
});
/** Play-along is a plugin of its own: without it, no button. */
const playAlong = (() => {
  try {
    return ctx.services.get('playAlong');
  } catch {
    return undefined;
  }
})();
/** What the unit offers to play along: its last song, or its groove. */
const playable = computed(() => !!(song.value || unit.value?.groove));
function playSong(): void {
  const groove = unit.value!.groove;
  if (!song.value && groove) {
    const project = grooveProject(groove, { title: t(groove.title), name: t('learn-path.song.drumsTrack') }, ctx.services.get('formats'));
    playAlong!.open({
      id: `${path.value!.id}.${unit.value!.id}.groove`,
      title: t(groove.title),
      project,
      wait: true,
      back: route.fullPath,
    });
    return;
  }
  // a song sung in any octave is sung: its melody goes on a voice track, for play-along's singing
  const { title, notes, anyOctave } = song.value!;
  const instrument = anyOctave ? 'voice' : song.value!.instrument;
  const theory = ctx.services.get('theory');
  const project = songProject(
    notes.map((n) => theory.parseNote(n) ?? 60),
    { title: t(title), instrument, names: { melody: t('learn-path.song.melodyTrack'), backing: t('learn-path.song.backingTrack') } },
    ctx.services.get('formats'),
  );
  playAlong!.open({ id: `${path.value!.id}.${unit.value!.id}.song`, title: t(title), project, wait: true, back: route.fullPath });
}
function onFinished(): void {
  learner.finish(path.value!.id, unit.value!.id, unit.value!.exercises.length);
  finished.value = true;
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="learn-unit">
    <TwPageHeader :title="unit ? t(unit.title) : t('learn-path.missing')" :subtitle="path ? t(path.title) : undefined" />
    <UnitPlayer v-if="unit && !finished" :unit="unit" :learner="learner" @finished="onFinished" />
    <TwCard v-else-if="finished" class="text-center" data-testid="learn-result">
      <p class="text-5xl" aria-hidden="true">🎉</p>
      <p class="font-display text-2xl font-semibold">{{ t('learn-path.result.title') }}</p>
      <p data-testid="learn-result-xp">⭐ {{ t('learn-path.result.xp', { xp: unit!.exercises.length * XP_PER_EXERCISE }) }}</p>
      <p>🔥 {{ t('learn-path.streak', { days: learner.streak.value }, learner.streak.value) }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <TwButton v-if="playable && playAlong" data-testid="learn-play-along" @click="playSong"
          >🎮 {{ t('learn-path.result.playAlong') }}</TwButton
        >
        <TwButton variant="primary" to="/learn-path" data-testid="learn-back">{{ t('learn-path.result.back') }}</TwButton>
      </div>
    </TwCard>
    <TwButton v-else to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
  </section>
</template>
