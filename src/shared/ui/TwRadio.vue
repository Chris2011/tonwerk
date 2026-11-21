<script setup lang="ts" generic="T extends string">
import TwInput from './TwInput.vue';

/** Radio button: a TwInput with `type="radio"` and the radio look. Radios with the same `name` form one group; other attributes go to the input element. */
const model = defineModel<T>({ required: true });
const { value, name, size = 'sm' } = defineProps<{ value: T; name: string; size?: 'sm' | 'md' }>();
</script>

<template>
  <TwInput v-model="model" type="radio" class="radio radio-primary" :class="{ 'radio-sm': size === 'sm' }" :name="name" :value="value" />
</template>
