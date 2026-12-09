<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import type { Exercise } from './types';

/** Built-in exercise type `lesson`: a short text to read, then on. Data: `icon`, `title` and `text` (i18n keys). */
const { exercise } = defineProps<{ exercise: Exercise }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col items-center gap-4 text-center" data-testid="lesson">
    <p class="grow-0 text-6xl" aria-hidden="true">{{ exercise.icon }}</p>
    <p class="grow-0 font-display text-2xl font-semibold">{{ t(exercise.title as string) }}</p>
    <p class="max-w-prose grow-0 text-lg whitespace-pre-line">{{ t(exercise.text as string) }}</p>
    <TwButton variant="primary" class="mt-auto" data-testid="exercise-next" @click="emit('done')">{{ t('learn-path.next') }}</TwButton>
  </div>
</template>
