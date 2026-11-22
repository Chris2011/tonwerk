<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwSelect } from '@/shared/ui';

/** Own tuning: one note per string, within an octave around the instrument's standard tuning. */
const { strings, standard, noteName } = defineProps<{
  strings: readonly number[];
  standard: readonly number[];
  noteName: (midi: number) => string;
}>();
const emit = defineEmits<{ change: [index: number, midi: number] }>();
const { t } = useI18n();

const RANGE = 12;
const options = (index: number) =>
  Array.from({ length: 2 * RANGE + 1 }, (_, i) => {
    const midi = standard[index]! - RANGE + i;
    return { value: String(midi), label: noteName(midi) };
  });
</script>

<template>
  <fieldset class="flex flex-wrap items-center justify-center gap-2" data-testid="tuner-custom">
    <legend class="mb-2 w-full text-center text-sm opacity-70">{{ t('tuner.custom.legend') }}</legend>
    <TwSelect
      v-for="(midi, index) in strings"
      :key="index"
      size="sm"
      :model-value="String(midi)"
      :options="options(index)"
      :label="t('tuner.custom.string', { n: index + 1 })"
      @update:model-value="(value: string) => emit('change', index, Number(value))"
    />
  </fieldset>
</template>
