<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard } from '@/shared/ui';
import type { Learner } from './learner';
import type { PagePath } from './pagePaths';

/** A path with its units or levels – done, next or still locked. */
const { path, learner } = defineProps<{ path: PagePath; learner: Learner }>();
const { t } = useI18n();

// `locked` is true or left out: on a link, `disabled="false"` would still read as disabled.
const STATES = {
  done: { icon: '✓', tone: 'text-success', key: 'learn-path.unit.again', variant: 'ghost', locked: undefined },
  open: { icon: '▶', tone: 'text-primary', key: 'learn-path.unit.start', variant: 'default', locked: undefined },
  locked: { icon: '🔒', tone: 'opacity-50', key: 'learn-path.unit.locked', variant: 'ghost', locked: true },
} as const;
const stateOf = (index: number) => {
  if (learner.isDone(path.id, path.units[index]!.id)) {
    return STATES.done;
  }
  return learner.isOpen(path, index) ? STATES.open : STATES.locked;
};
</script>

<template>
  <TwCard as="section" :data-testid="`learn-path-${path.id}`">
    <header class="flex items-center gap-3">
      <span class="text-3xl" aria-hidden="true">{{ path.icon }}</span>
      <span>
        <span v-if="path.subtitle" class="block text-sm opacity-70">{{ t(path.subtitle) }}</span>
        <span class="block font-display text-xl font-semibold">{{ t(path.title) }}</span>
      </span>
    </header>
    <ol class="space-y-2">
      <li v-for="(unit, index) in path.units" :key="unit.id" class="flex items-center gap-3">
        <span class="w-6 text-center" :class="stateOf(index).tone" aria-hidden="true">{{ stateOf(index).icon }}</span>
        <span class="flex-1">
          {{ t(unit.title) }}
          <span v-if="unit.level !== undefined" class="block text-sm opacity-70">{{
            t('learn-path.skills.level', { level: unit.level + 1 })
          }}</span>
        </span>
        <TwButton
          size="sm"
          :variant="stateOf(index).variant"
          :disabled="stateOf(index).locked"
          :to="stateOf(index).locked ? undefined : unit.to"
          :data-testid="`learn-unit-${unit.id}`"
        >
          {{ t(stateOf(index).key) }}
        </TwButton>
      </li>
    </ol>
  </TwCard>
</template>
