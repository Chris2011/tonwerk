<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';
import PlayAlongButton from './PlayAlongButton.vue';
import { XP_PER_EXERCISE } from './progress';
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
function onFinished(): void {
  learner.finish(path.value!.id, unit.value!.id, unit.value!.exercises.length);
  finished.value = true;
}
</script>

<template>
  <section class="mx-auto max-w-2xl" data-testid="learn-unit">
    <TwPageHeader :title="unit ? t(unit.title) : t('learn-path.missing')" :subtitle="path ? t(path.title) : undefined" />
    <UnitPlayer :instrument="path!.id" v-if="unit && !finished" :unit="unit" :learner="learner" @finished="onFinished" />
    <TwCard v-else-if="finished" class="text-center" data-testid="learn-result">
      <p class="text-5xl" aria-hidden="true">🎉</p>
      <p class="font-display text-2xl font-semibold">{{ t('learn-path.result.title') }}</p>
      <p data-testid="learn-result-xp">⭐ {{ t('learn-path.result.xp', { xp: unit!.exercises.length * XP_PER_EXERCISE }) }}</p>
      <p>🔥 {{ t('learn-path.streak', { days: learner.streak.value }, learner.streak.value) }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <PlayAlongButton :ctx="ctx" :id="`${path!.id}.${unit!.id}`" :unit="unit!" />
        <TwButton variant="primary" to="/learn-path" data-testid="learn-back">{{ t('learn-path.result.back') }}</TwButton>
      </div>
    </TwCard>
    <TwButton v-else to="/learn-path">{{ t('learn-path.result.back') }}</TwButton>
  </section>
</template>
