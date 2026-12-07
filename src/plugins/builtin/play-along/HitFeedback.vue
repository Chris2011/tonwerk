<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwBadge } from '@/shared/ui';
import type { Outcome } from './engine/match';

/**
 * The last note judged, as it happens – for every view, the score too: hit (dead on, or how many ms early or late),
 * a wrong note, or missed. Announced politely to screen readers.
 */
const { outcomes } = defineProps<{ outcomes: ReadonlyMap<number, Outcome> }>();
const { t } = useI18n();

const TONES = { hit: 'success', wrong: 'error', missed: 'neutral' } as const;
/** The outcomes come in the order the notes were judged: the last one is the newest. */
const last = computed(() => [...outcomes.values()].at(-1));
const text = computed(() => {
  const outcome = last.value;
  if (outcome?.result !== 'hit') {
    return outcome ? t(`play-along.feedback.${outcome.result}`) : '';
  }
  const ms = Math.abs(Math.round(outcome.offset));
  return outcome.perfect || ms === 0
    ? t('play-along.feedback.perfect')
    : t(outcome.offset < 0 ? 'play-along.feedback.early' : 'play-along.feedback.late', { ms });
});
</script>

<template>
  <!-- always as tall as a badge, so nothing below it jumps when the first note is judged -->
  <p class="flex min-h-6 items-center" role="status" aria-live="polite" data-testid="play-along-feedback" :data-result="last?.result">
    <TwBadge v-if="last" :tone="TONES[last.result]">{{ text }}</TwBadge>
  </p>
</template>
