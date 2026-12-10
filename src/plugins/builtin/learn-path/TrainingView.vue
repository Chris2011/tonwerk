<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import { TwBadge, TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import { generateUnit } from './generateUnit';
import type { Theory } from './generators';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import { XP_PER_EXERCISE } from './progress';
import UnitPlayer from './UnitPlayer.vue';

/**
 * Endless training of one skill: a unit generated for the level reached – about a third on the player's weak items –
 * then the next one. The level goes up from 90 % right at the first try and back below 60 %.
 */
const { learner, theory } = defineProps<{ learner: Learner; theory: Theory }>();
const { t } = useI18n();
const route = useRoute();

const curriculum = computed(() => registry.curricula.find((c) => c.id === route.params.curriculum));
const skill = computed(() => curriculum.value?.skills.find((s) => s.id === route.params.skill));
const key = computed(() => `${curriculum.value?.id}/${skill.value?.id}`);
/** The same skill and unit count give the same unit: one number from the name, plus the units played. */
const seedOf = (text: string, units: number) => [...text].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7) + units * 7919;

/** After a unit: how it went, and where the level went. */
const result = shallowRef<{ score: number; before: number; after: number }>();
/** Made once per round – the answers change the weak items, and the unit must not change while it is played. */
function makeUnit() {
  if (!curriculum.value || !skill.value) {
    return undefined;
  }
  const { level, units } = learner.training(key.value);
  return generateUnit(
    { curriculum: curriculum.value, skill: skill.value.id, level, seed: seedOf(key.value, units), focus: learner.weakest(6) },
    theory,
  );
}
const unit = shallowRef(makeUnit());
watch(key, () => {
  result.value = undefined;
  unit.value = makeUnit();
});
const levelOf = () => learner.training(key.value).level;
const stage = computed(() => skill.value?.levels[levelOf()]?.stage);

/** Up, back or the same level, by the sign of the change. */
const MOVES: Record<number, string> = { 1: 'learn-path.training.up', [-1]: 'learn-path.training.down', 0: 'learn-path.training.same' };
const move = computed(() => MOVES[Math.sign(result.value!.after - result.value!.before)]!);
function onFinished(score: number): void {
  const before = levelOf();
  learner.finishTraining(key.value, score, skill.value!.levels.length, unit.value!.exercises.length);
  result.value = { score, before, after: levelOf() };
}
function next(): void {
  result.value = undefined;
  unit.value = makeUnit();
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="learn-training">
    <TwPageHeader :title="skill ? t(skill.title) : t('learn-path.missing')" :subtitle="curriculum ? t(curriculum.title) : undefined" />
    <p v-if="skill && stage" class="mb-3 flex items-center gap-2 text-sm" data-testid="training-level">
      <TwBadge>{{ t(`learn-path.training.stages.${stage}`) }}</TwBadge>
      {{ t('learn-path.training.level', { level: levelOf() + 1, levels: skill.levels.length }) }}
    </p>
    <UnitPlayer :instrument="curriculum!.id" v-if="unit && !result" :key="unit.id" :unit="unit" :learner="learner" @finished="onFinished" />
    <TwCard v-else-if="result" class="text-center" data-testid="training-result">
      <p class="text-5xl" aria-hidden="true">🎯</p>
      <p class="font-display text-2xl font-semibold">
        {{ t('learn-path.training.score', { right: Math.round(result.score * unit!.exercises.length), total: unit!.exercises.length }) }}
      </p>
      <p data-testid="training-move">{{ t(move, { level: result.after + 1 }) }}</p>
      <p>⭐ {{ t('learn-path.result.xp', { xp: unit!.exercises.length * XP_PER_EXERCISE }) }}</p>
      <div class="flex justify-center gap-2">
        <TwButton to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
        <TwButton variant="primary" data-testid="training-next" @click="next">{{ t('learn-path.training.next') }}</TwButton>
      </div>
    </TwCard>
    <TwButton v-else to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
  </section>
</template>
