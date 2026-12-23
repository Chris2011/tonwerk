<script setup lang="ts">
import { computed } from 'vue';
import TwInput from './TwInput.vue';

/** Slider for a number: a TwInput of type range with the slider look. `label` is the accessible name. */
const model = defineModel<number>({ required: true });
const {
  min,
  max,
  step = 1,
  label,
  vertical = false,
} = defineProps<{
  min: number;
  max: number;
  step?: number;
  label: string;
  /** From bottom to top, like a fader. */
  vertical?: boolean;
}>();

// Touch screens: a see-through border on both sides makes 44 px to grab; the slider itself stays as slim as before.
const LOOKS = {
  false:
    'w-full pointer-coarse:box-content pointer-coarse:border-y-12 pointer-coarse:border-transparent pointer-coarse:rounded-[1rem/1.75rem]',
  // border-y follows the writing mode: here it is left and right
  true: 'range-vertical h-40 pointer-coarse:box-content pointer-coarse:border-y-12 pointer-coarse:border-transparent pointer-coarse:rounded-[1.75rem/1rem]',
} as const;
// The input speaks text; the slider's users want a number.
const text = computed({ get: () => String(model.value), set: (value: string) => (model.value = Number(value)) });
</script>

<template>
  <TwInput
    v-model="text"
    type="range"
    class="range range-primary range-sm"
    :class="LOOKS[`${vertical}`]"
    :min="min"
    :max="max"
    :step="step"
    :aria-label="label"
  />
</template>
