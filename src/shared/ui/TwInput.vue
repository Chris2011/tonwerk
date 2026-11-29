<script setup lang="ts" generic="T extends string | boolean">
/**
 * The base input of the library. Text field by default (`type="password"` hides what is typed, e.g. a key); `variant="bare"` drops the frame, e.g. for the search
 * line of a dialog. With `type="radio"`, `"checkbox"` or `"range"` it is a plain input that TwRadio, TwToggle or
 * TwRange styles (a checkbox binds a boolean). Other attributes go to the <input>.
 */
const model = defineModel<T>({ required: true });
const { variant = 'default', type = 'text' } = defineProps<{
  variant?: 'default' | 'bare';
  type?: 'text' | 'search' | 'password' | 'radio' | 'checkbox' | 'range';
}>();

// Full class names per type and variant: looked up, not assembled with conditions (Tailwind needs full names).
const TYPES = { text: 'input w-full', search: 'input w-full', password: 'input w-full', radio: '', checkbox: '', range: '' } as const;
const VARIANTS = {
  default: '',
  bare: 'input-ghost rounded-none border-0 border-b border-base-300 px-5 py-7 text-lg focus:outline-none',
} as const;
</script>

<template>
  <input v-model="model" :type="type" :class="[TYPES[type], VARIANTS[variant]]" />
</template>
