<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { stringLook } from './stringLook';

/**
 * One button per string; tapping plays its reference note. The string being tuned is highlighted, strings
 * that were held in tune turn green with a check mark.
 */
const { notes, active, tuned } = defineProps<{ notes: string[]; active: number | null; tuned: readonly number[] }>();
const emit = defineEmits<{ play: [index: number] }>();
const { t } = useI18n();
</script>

<template>
  <div
    role="group"
    :aria-label="t('tuner.strings')"
    class="flex flex-wrap justify-center gap-1.5 sm:gap-2"
    data-testid="tuner-strings"
    data-tour="tuner-strings"
  >
    <TwButton
      v-for="(note, index) in notes"
      :key="index"
      :variant="stringLook(index, active, tuned).variant"
      class="min-w-12"
      :aria-pressed="index === active"
      :aria-label="t(stringLook(index, active, tuned).label, { note })"
      :data-tuned="tuned.includes(index)"
      @click="emit('play', index)"
    >
      {{ note }}<span v-if="tuned.includes(index)" aria-hidden="true" class="ml-0.5">✓</span>
    </TwButton>
  </div>
</template>
