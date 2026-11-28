<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwPageHeader } from '@/shared/ui';
import type { Learner } from './learner';
import { registry } from './learnPathService';

/** The learning page: points and streak, then every path with its units – done, next or still locked. */
const { learner } = defineProps<{ learner: Learner }>();
const { t } = useI18n();

// `locked` is true or left out: on a link, `disabled="false"` would still read as disabled.
const STATES = {
  done: { icon: '✓', tone: 'text-success', key: 'learn-path.unit.again', variant: 'ghost', locked: undefined },
  open: { icon: '▶', tone: 'text-primary', key: 'learn-path.unit.start', variant: 'primary', locked: undefined },
  locked: { icon: '🔒', tone: 'opacity-50', key: 'learn-path.unit.locked', variant: 'ghost', locked: true },
} as const;
const stateOf = (path: (typeof registry.paths)[number], index: number) => {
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

      <p v-if="!registry.paths.length" class="opacity-70" data-testid="learn-empty">{{ t('learn-path.empty') }}</p>
      <TwCard v-for="path in registry.paths" :key="path.id" as="section" :data-testid="`learn-path-${path.id}`">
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
            <span class="flex-1">{{ t(unit.title) }}</span>
            <TwButton
              size="sm"
              :variant="stateOf(path, index).variant"
              :disabled="stateOf(path, index).locked"
              :to="stateOf(path, index).locked ? undefined : `/learn-path/${path.id}/${unit.id}`"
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
