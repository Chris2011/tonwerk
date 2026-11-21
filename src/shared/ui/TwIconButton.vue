<script setup lang="ts">
import TwButton from './TwButton.vue';

/** Square ghost button that shows only an icon. `label` is required: it is the accessible name and the tooltip. */
const { label, size = 'md' } = defineProps<{ label: string; size?: 'xs' | 'sm' | 'md' }>();
</script>

<template>
  <TwButton variant="ghost" square :size="size" :aria-label="label" :title="label">
    <span aria-hidden="true" class="leading-none" :class="size === 'md' ? 'text-lg' : 'text-sm'"><slot /></span>
  </TwButton>
</template>
