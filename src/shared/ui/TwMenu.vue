<script setup lang="ts">
/** List of TwMenuItem entries, vertical by default. */
const { horizontal = false } = defineProps<{ horizontal?: boolean }>();
</script>

<template>
  <ul class="menu" :class="horizontal ? 'menu-horizontal gap-1 p-0' : 'w-full flex-nowrap'">
    <slot />
  </ul>
</template>
