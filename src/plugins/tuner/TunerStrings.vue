<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

/** One button per string; tapping plays its reference note. The string being tuned is highlighted. */
const { notes, active } = defineProps<{ notes: string[]; active: number | null }>();
const emit = defineEmits<{ play: [index: number] }>();
const { t } = useI18n();
</script>

<template>
  <div role="group" :aria-label="t('tuner.strings')" class="flex flex-wrap justify-center gap-1.5 sm:gap-2" data-testid="tuner-strings">
    <TwButton
      v-for="(note, index) in notes"
      :key="index"
      :variant="index === active ? 'primary' : 'outline'"
      class="min-w-12"
      :aria-pressed="index === active"
      :aria-label="t('tuner.playString', { note })"
      @click="emit('play', index)"
    >
      {{ note }}
    </TwButton>
  </div>
</template>
