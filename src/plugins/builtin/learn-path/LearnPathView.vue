<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge, TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { skillPathsOf } from './skillPaths';

/**
 * The learning page: points and streak, the endless training of every instrument (each skill with its level), then
 * every written path with its units and every skill path with its levels – done, next or still locked.
 */
const { learner } = defineProps<{ learner: Learner }>();
const { t } = useI18n();

// `locked` is true or left out: on a link, `disabled="false"` would still read as disabled.
const STATES = {
  done: { icon: '✓', tone: 'text-success', key: 'learn-path.unit.again', variant: 'ghost', locked: undefined },
  open: { icon: '▶', tone: 'text-primary', key: 'learn-path.unit.start', variant: 'primary', locked: undefined },
  locked: { icon: '🔒', tone: 'opacity-50', key: 'learn-path.unit.locked', variant: 'ghost', locked: true },
} as const;
const levelOf = (curriculum: string, skill: string) => learner.training(`${curriculum}/${skill}`).level;
/** Written paths, then skill paths: one list, each unit or level with its page. */
const paths = computed(() => [
  ...registry.paths.map((path) => ({
    ...path,
    to: `/learn-path/${path.id}`,
    units: path.units.map((u) => ({ id: u.id, title: u.title, level: undefined })),
  })),
  ...registry.curricula.flatMap(skillPathsOf).map((path) => ({ ...path, to: `/learn-path/skills/${path.id}` })),
]);
const workout = computed(() => registry.curricula.some((c) => skillPathsOf(c).length));
const challenge = computed(() => registry.curricula.some((c) => c.challenge));
const stateOf = (path: (typeof paths.value)[number], index: number) => {
  if (learner.isDone(path.id, path.units[index]!.id)) {
    return STATES.done;
  }
  return learner.isOpen(path, index) ? STATES.open : STATES.locked;
};
</script>

<template>
  <section>
    <TwPageHeader :title="t('learn-path.page.title')" :subtitle="t('learn-path.page.subtitle')" />
    <div class="mx-auto max-w-2xl space-y-6">
      <div class="flex gap-6 text-lg font-medium" data-testid="learn-stats">
        <span data-testid="learn-xp">⭐ {{ t('learn-path.xp', { xp: learner.xp.value }) }}</span>
        <span data-testid="learn-streak">🔥 {{ t('learn-path.streak', { days: learner.streak.value }, learner.streak.value) }}</span>
      </div>

      <TwCard v-if="workout" as="section" data-testid="learn-workout">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-3xl" aria-hidden="true">💪</span>
          <span class="min-w-0 flex-1">
            <span class="block font-display text-xl font-semibold">{{ t('learn-path.workout.title') }}</span>
            <span class="block text-sm opacity-70">{{ t('learn-path.workout.subtitle') }}</span>
          </span>
          <span v-if="learner.workoutDone.value" class="text-success" data-testid="learn-workout-done"
            >✓ {{ t('learn-path.workout.doneToday') }}</span
          >
          <TwButton :variant="learner.workoutDone.value ? 'ghost' : 'primary'" to="/learn-path/workout" data-testid="learn-workout-open">
            {{ t(learner.workoutDone.value ? 'learn-path.unit.again' : 'learn-path.workout.start') }}
          </TwButton>
        </div>
      </TwCard>

      <TwCard v-if="challenge" as="section" data-testid="learn-challenge">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-3xl" aria-hidden="true">🏆</span>
          <span class="min-w-0 flex-1">
            <span class="block font-display text-xl font-semibold">{{ t('learn-path.challenge.title') }}</span>
            <span class="block text-sm opacity-70">{{ t('learn-path.challenge.subtitle') }}</span>
          </span>
          <TwButton to="/learn-path/challenge" data-testid="learn-challenge-open">{{ t('learn-path.challenge.open') }}</TwButton>
        </div>
      </TwCard>

      <TwCard v-for="curriculum in registry.curricula" :key="curriculum.id" as="section" :data-testid="`learn-training-${curriculum.id}`">
        <header class="flex items-center gap-3">
          <span class="text-3xl" aria-hidden="true">♾️</span>
          <span>
            <span class="block text-sm opacity-70">{{ t('learn-path.training.subtitle') }}</span>
            <span class="block font-display text-xl font-semibold">{{ t(curriculum.title) }}</span>
          </span>
        </header>
        <ol class="space-y-2">
          <li v-for="skill in curriculum.skills" :key="skill.id" class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <!-- phones: the name on a line of its own, then level and button -->
            <span class="min-w-0 basis-full sm:flex-1 sm:basis-0">{{ t(skill.title) }}</span>
            <TwBadge>{{ t(`learn-path.training.stages.${skill.levels[levelOf(curriculum.id, skill.id)]!.stage}`) }}</TwBadge>
            <span class="text-sm opacity-70 sm:w-24">
              {{ t('learn-path.training.level', { level: levelOf(curriculum.id, skill.id) + 1, levels: skill.levels.length }) }}
            </span>
            <TwButton
              size="sm"
              variant="primary"
              class="ml-auto sm:ml-0"
              :to="`/learn-path/training/${curriculum.id}/${skill.id}`"
              :data-testid="`train-${skill.id}`"
            >
              {{ t('learn-path.training.train') }}
            </TwButton>
          </li>
        </ol>
      </TwCard>

      <p v-if="!paths.length" class="opacity-70" data-testid="learn-empty">{{ t('learn-path.empty') }}</p>
      <TwCard v-for="path in paths" :key="path.id" as="section" :data-testid="`learn-path-${path.id}`">
        <header class="flex items-center gap-3">
          <span class="text-3xl" aria-hidden="true">{{ path.icon }}</span>
          <span>
            <span v-if="path.subtitle" class="block text-sm opacity-70">{{ t(path.subtitle) }}</span>
            <span class="block font-display text-xl font-semibold">{{ t(path.title) }}</span>
          </span>
        </header>
        <ol class="space-y-2">
          <li v-for="(unit, index) in path.units" :key="unit.id" class="flex items-center gap-3">
            <span class="w-6 text-center" :class="stateOf(path, index).tone" aria-hidden="true">{{ stateOf(path, index).icon }}</span>
            <span class="flex-1">
              {{ t(unit.title) }}
              <span v-if="unit.level !== undefined" class="block text-sm opacity-70">{{
                t('learn-path.skills.level', { level: unit.level + 1 })
              }}</span>
            </span>
            <TwButton
              size="sm"
              :variant="stateOf(path, index).variant"
              :disabled="stateOf(path, index).locked"
              :to="stateOf(path, index).locked ? undefined : `${path.to}/${unit.id}`"
              :data-testid="`learn-unit-${unit.id}`"
            >
              {{ t(stateOf(path, index).key) }}
            </TwButton>
          </li>
        </ol>
      </TwCard>
    </div>
  </section>
</template>
