<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSelect } from '@/shared/ui';
import { challengeSong, weekOf } from './challenge';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { dayOf } from './progress';
import { songProject } from './songProject';

/**
 * The weekly challenge: a song made for this week, played in play-along, with a score to beat – the best of the last
 * week played. Only fair runs count: the whole song as written, at full tempo, without waiting for each note.
 */
const { learner, ctx } = defineProps<{ learner: Learner; ctx: PluginContext }>();
const { t, n } = useI18n();

const week = weekOf(dayOf(new Date()));
const curricula = computed(() => registry.curricula.filter((c) => c.challenge));
const options = computed(() => curricula.value.map((c) => ({ value: c.id, label: t(c.title) })));
const chosen = computed(() => curricula.value.find((c) => c.id === learner.workoutCurriculum.value) ?? curricula.value[0]);
const goal = computed(() => (chosen.value ? learner.challengeGoal(week, chosen.value.id) : 0));
const best = computed(() => (chosen.value ? learner.challengeBest(week, chosen.value.id) : 0));
const beaten = computed(() => best.value > goal.value);

/** Play-along is a plugin of its own. */
const playAlong = (() => {
  try {
    return ctx.services.get('playAlong');
  } catch {
    return undefined;
  }
})();

function play(): void {
  const curriculum = chosen.value!;
  const theory = ctx.services.get('theory');
  const title = t('learn-path.challenge.song');
  const project = songProject(
    challengeSong(curriculum, week, theory).map((note) => theory.parseNote(note) ?? 60),
    {
      title,
      instrument: curriculum.instrument,
      names: { melody: t('learn-path.song.melodyTrack'), backing: t('learn-path.song.backingTrack') },
    },
    ctx.services.get('formats'),
  );
  const toBeat = goal.value;
  playAlong!.open({
    id: `challenge.${week}.${curriculum.id}`,
    title,
    project,
    back: '/learn-path/challenge',
    onResult({ points, fair }) {
      if (!fair) {
        ctx.ui.toast({ kind: 'info', text: 'learn-path.challenge.unfair', timeoutMs: 8000 });
        return;
      }
      learner.finishChallenge(week, curriculum.id, points);
      if (points > toBeat) {
        ctx.ui.toast({ kind: 'success', text: 'learn-path.challenge.beatenNow' });
      }
    },
  });
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="challenge">
    <TwPageHeader :title="t('learn-path.challenge.title')" :subtitle="t('learn-path.challenge.subtitle')" />
    <TwAlert v-if="!playAlong || !chosen" tone="info">{{ t('learn-path.challenge.missing') }}</TwAlert>
    <TwCard v-else>
      <p class="grow-0 text-5xl" aria-hidden="true">{{ beaten ? '🏆' : '🎯' }}</p>
      <dl class="grid grid-cols-2 gap-3">
        <div>
          <dt class="text-sm opacity-70">{{ t('learn-path.challenge.goal') }}</dt>
          <dd class="font-display text-2xl font-semibold tabular-nums" data-testid="challenge-goal">{{ n(goal) }}</dd>
        </div>
        <div>
          <dt class="text-sm opacity-70">{{ t('learn-path.challenge.best') }}</dt>
          <dd class="font-display text-2xl font-semibold tabular-nums" data-testid="challenge-best">{{ best ? n(best) : '–' }}</dd>
        </div>
      </dl>
      <p v-if="beaten" class="grow-0 font-medium text-success" data-testid="challenge-beaten">✓ {{ t('learn-path.challenge.beaten') }}</p>
      <p class="grow-0 text-sm opacity-70">{{ t('learn-path.challenge.rules') }}</p>
      <div class="flex flex-wrap items-center gap-3">
        <TwSelect
          v-if="options.length > 1"
          :model-value="chosen.id"
          :options="options"
          :label="t('learn-path.workout.instrument')"
          data-testid="challenge-instrument"
          @update:model-value="learner.workoutCurriculum.value = $event"
        />
        <TwButton variant="primary" data-testid="challenge-play" @click="play">🎮 {{ t('learn-path.challenge.play') }}</TwButton>
        <TwButton to="/learn-path" variant="ghost">{{ t('learn-path.result.back') }}</TwButton>
      </div>
    </TwCard>
  </section>
</template>
