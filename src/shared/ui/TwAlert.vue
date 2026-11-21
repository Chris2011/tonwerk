<script setup lang="ts">
/** Message box. Errors are announced at once (`alert`), everything else politely (`status`). */
const { tone = 'info', icon } = defineProps<{ tone?: 'info' | 'success' | 'error'; icon?: string }>();

const TONES = { info: 'alert-info', success: 'alert-success', error: 'alert-error' } as const;
const ROLES = { info: 'status', success: 'status', error: 'alert' } as const;
</script>

<template>
  <div class="alert alert-soft" :class="TONES[tone]" :role="ROLES[tone]">
    <span v-if="icon" aria-hidden="true">{{ icon }}</span>
    <div class="flex-1"><slot /></div>
    <slot name="actions" />
  </div>
</template>
