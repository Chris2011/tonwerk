<script lang="ts">
import { shallowRef } from 'vue';

/** "More" was opened: stays so until the app closes, so coming back from a training finds it open. */
const moreAsked = shallowRef(false);
</script>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwBadge, TwButton, TwCard, TwPageHeader, TwStartCard } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { nextUnit, skillPaths, writtenPaths } from './pagePaths';
import PathCard from './PathCard.vue';

/**
 * The learning page: the unit to play next, points and streak, the daily workout and the written paths. Behind "More"
 * (always there in pro mode) the weekly challenge, the endless training of every skill and the skill paths.
 */
const { learner, ctx } = defineProps<{ learner: Learner; ctx: PluginContext }>();
const { t } = useI18n();
const settings = ctx.services.get('settings');

const levelOf = (curriculum: string, skill: string) => learner.training(`${curriculum}/${skill}`).level;
const written = computed(writtenPaths);
const skills = computed(skillPaths);
const next = computed(() => nextUnit([...written.value, ...skills.value], learner));
const challenge = computed(() => registry.curricula.some((c) => c.challenge));

const pro = computed(() => settings.mode() === 'pro');
/** Without written paths there is nothing else to show. */
const moreShown = computed(() => pro.value || moreAsked.value || !written.value.length);
</script>

<template>
  <section>
    <TwPageHeader :title="t('learn-path.page.title')" :subtitle="t('learn-path.page.subtitle')" />
    <div class="mx-auto max-w-2xl space-y-6">
      <TwStartCard
        v-if="next"
        :label="t(next.since === undefined ? 'learn-path.upNext.start' : 'learn-path.upNext.continue')"
        :icon="next.path.icon"
        :title="t(next.unit.title)"
        :text="t(next.path.title)"
        :action="t('learn-path.upNext.go')"
        :to="next.unit.to"
        data-testid="learn-next"
      />
      <div class="flex gap-6 text-lg font-medium" data-testid="learn-stats">
        <span data-testid="learn-xp">⭐ {{ t('learn-path.xp', { xp: learner.xp.value }) }}</span>
        <span data-testid="learn-streak">🔥 {{ t('learn-path.streak', { days: learner.streak.value }, learner.streak.value) }}</span>
      </div>

      <TwCard v-if="skills.length" as="section" data-testid="learn-workout">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-3xl" aria-hidden="true">💪</span>
          <span class="min-w-0 flex-1">
            <span class="block font-display text-xl font-semibold">{{ t('learn-path.workout.title') }}</span>
            <span class="block text-sm opacity-70">{{ t('learn-path.workout.subtitle') }}</span>
          </span>
          <span v-if="learner.workoutDone.value" class="text-success" data-testid="learn-workout-done"
            >✓ {{ t('learn-path.workout.doneToday') }}</span
          >
          <TwButton :variant="learner.workoutDone.value ? 'ghost' : 'default'" to="/learn-path/workout" data-testid="learn-workout-open">
            {{ t(learner.workoutDone.value ? 'learn-path.unit.again' : 'learn-path.workout.start') }}
          </TwButton>
        </div>
      </TwCard>

      <p v-if="!written.length && !skills.length" class="opacity-70" data-testid="learn-empty">{{ t('learn-path.empty') }}</p>
      <PathCard v-for="path in written" :key="path.id" :path="path" :learner="learner" />

      <template v-if="registry.curricula.length">
        <TwButton v-if="!pro && written.length" :aria-expanded="moreShown" data-testid="learn-more" @click="moreAsked = !moreAsked">
          {{ t(moreShown ? 'learn-path.page.less' : 'learn-path.page.more') }}
        </TwButton>
        <template v-if="moreShown">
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

          <TwCard
            v-for="curriculum in registry.curricula"
            :key="curriculum.id"
            as="section"
            :data-testid="`learn-training-${curriculum.id}`"
          >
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
                  class="ml-auto sm:ml-0"
                  :to="`/learn-path/training/${curriculum.id}/${skill.id}`"
                  :data-testid="`train-${skill.id}`"
                >
                  {{ t('learn-path.training.train') }}
                </TwButton>
              </li>
            </ol>
          </TwCard>

          <PathCard v-for="path in skills" :key="path.id" :path="path" :learner="learner" />
        </template>
      </template>
    </div>
  </section>
</template>
