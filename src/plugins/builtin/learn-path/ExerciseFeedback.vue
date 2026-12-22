<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

/**
 * The bottom of every exercise: what the last try was – after a wrong one `help`, if the exercise has some –, or a hint, and "Next" once it is solved. Both keep
 * their room while empty, so nothing moves when they fill.
 */
const { state, hint = '', help = '' } = defineProps<{ state: 'none' | 'wrong' | 'right'; hint?: string; help?: string }>();
const emit = defineEmits<{ next: [] }>();
const { t } = useI18n();

const LINES = {
  none: { key: '', tone: 'opacity-70' },
  wrong: { key: 'learn-path.feedback.wrong', tone: 'text-warning' },
  right: { key: 'learn-path.feedback.right', tone: 'text-success' },
} as const;
</script>

<template>
  <!-- At the bottom of the exercise, so "Next" sits in the same place in every exercise. -->
  <div class="mt-auto space-y-3 pt-3 text-center">
    <p class="min-h-7" :class="LINES[state].tone" aria-live="polite" data-testid="exercise-feedback">
      {{ (state === 'wrong' && help) || (LINES[state].key ? t(LINES[state].key) : hint) }}
    </p>
    <TwButton
      variant="primary"
      :class="{ invisible: state !== 'right' }"
      :disabled="state !== 'right'"
      data-testid="exercise-next"
      @click="emit('next')"
    >
      {{ t('learn-path.next') }}
    </TwButton>
  </div>
</template>
