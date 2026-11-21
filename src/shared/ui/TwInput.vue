<script setup lang="ts" generic="T extends string">
import { computed } from 'vue';

/**
 * The base input of the library. Text field by default; `variant="bare"` drops the frame, e.g. for the search
 * line of a dialog. With `type="radio"` it is a plain radio input that TwRadio styles. Other attributes go to the <input>.
 */
const model = defineModel<T>({ required: true });
const { variant = 'default', type = 'text' } = defineProps<{ variant?: 'default' | 'bare'; type?: 'text' | 'search' | 'radio' }>();

const classes = computed(() =>
  type === 'radio'
    ? []
    : [
        'input w-full',
        variant === 'bare' && 'input-ghost rounded-none border-0 border-b border-base-300 px-5 py-7 text-lg focus:outline-none',
      ],
);
</script>

<template>
  <input v-model="model" :type="type" :class="classes" />
</template>
