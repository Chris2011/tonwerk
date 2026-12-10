<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwBadge, TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import PlayAlongButton from './PlayAlongButton.vue';
import { LEVEL_UP, XP_PER_EXERCISE } from './progress';
import { checkUnit, lengthOf, practiceUnit, skillPathsOf } from './skillPaths';
import type { LearnUnit } from './types';
import UnitPlayer from './UnitPlayer.vue';

/**
 * A level of a skill path: practise it as often as you like – a new unit each time, with a little song – or take the
 * check: 90 % right at the first try passes the level and opens the next one.
 */
const { learner, ctx } = defineProps<{ learner: Learner; ctx: PluginContext }>();
const { t } = useI18n();
const route = useRoute();
const theory = ctx.services.get('theory');

const path = computed(() => registry.curricula.flatMap(skillPathsOf).find((p) => p.id === route.params.path));
const index = computed(() => path.value?.units.findIndex((u) => u.id === route.params.step) ?? -1);
const step = computed(() => path.value?.units[index.value]);
const next = computed(() => path.value?.units[index.value + 1]);
const open = computed(() => !!step.value && learner.isOpen(path.value!, index.value));

/** What is being played (or was, once there is a score). */
const round = shallowRef<{ unit: LearnUnit; check: boolean }>();
const score = shallowRef<number>();
// the next level is the same page: it begins anew
watch(step, () => {
  round.value = undefined;
  score.value = undefined;
});
const passed = computed(() => !!round.value?.check && score.value! >= LEVEL_UP);

function begin(check: boolean): void {
  const seed = Math.floor(Math.random() * 2 ** 31);
  const unit = check
    ? checkUnit(path.value!, step.value!, seed, theory)
    : practiceUnit(path.value!, step.value!, seed, learner.weakest(6), theory);
  score.value = undefined;
  round.value = unit && { unit, check };
}
function onFinished(right: number): void {
  score.value = right;
  const count = round.value!.unit.exercises.length;
  if (passed.value) {
    learner.finish(path.value!.id, step.value!.id, count);
  } else {
    learner.finishPractice(count);
  }
}
const verdict = computed(() => {
  if (!round.value?.check) {
    return 'learn-path.skills.practised';
  }
  return passed.value ? 'learn-path.skills.passed' : 'learn-path.skills.notYet';
});
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="learn-step">
    <TwPageHeader :title="step ? t(step.title) : t('learn-path.missing')" :subtitle="path ? t(path.title) : undefined" />
    <p v-if="step" class="mb-3 flex items-center gap-2 text-sm">
      <TwBadge>{{ t(`learn-path.training.stages.${step.stage}`) }}</TwBadge>
      {{ t('learn-path.skills.level', { level: step.level + 1 }) }}
    </p>
    <UnitPlayer
      :instrument="path!.id"
      v-if="round && score === undefined"
      :key="round.unit.id"
      :unit="round.unit"
      :learner="learner"
      @finished="onFinished"
    />
    <TwCard v-else-if="step && open" class="text-center">
      <div v-if="round" data-testid="step-result">
        <p class="text-5xl" aria-hidden="true">{{ passed ? '🏆' : '🎯' }}</p>
        <p class="font-display text-2xl font-semibold" data-testid="step-verdict">{{ t(verdict) }}</p>
        <p>
          {{
            t('learn-path.training.score', { right: Math.round(score! * round.unit.exercises.length), total: round.unit.exercises.length })
          }}
        </p>
        <p>⭐ {{ t('learn-path.result.xp', { xp: round.unit.exercises.length * XP_PER_EXERCISE }) }}</p>
      </div>
      <p v-else>{{ t('learn-path.skills.intro', { count: lengthOf(path!, step, true) }) }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <TwButton to="/learn-path" variant="ghost">{{ t('learn-path.result.back') }}</TwButton>
        <PlayAlongButton v-if="round" :ctx="ctx" :id="`${path!.id}.${step.id}`" :unit="round.unit" />
        <template v-if="!passed">
          <TwButton :variant="round?.check === false ? 'default' : 'primary'" data-testid="step-practise" @click="begin(false)">
            {{ t('learn-path.skills.practise') }}
          </TwButton>
          <TwButton :variant="round?.check === false ? 'primary' : 'default'" data-testid="step-check" @click="begin(true)">
            {{ t('learn-path.skills.check') }}
          </TwButton>
        </template>
        <TwButton v-else-if="next" variant="primary" :to="`/learn-path/skills/${path!.id}/${next.id}`" data-testid="step-next">
          {{ t('learn-path.skills.next') }}
        </TwButton>
      </div>
    </TwCard>
    <template v-else>
      <p v-if="step" class="mb-3" data-testid="step-locked">🔒 {{ t('learn-path.skills.locked') }}</p>
      <TwButton to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
    </template>
  </section>
</template>
