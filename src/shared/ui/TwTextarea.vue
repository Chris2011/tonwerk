<script setup lang="ts">
/**
 * A text field for several lines (native <textarea>), e.g. a chat message. `rows` sets the height; other attributes go
 * to the <textarea>, so give it an accessible name (`aria-label` or a <label for>).
 */
const model = defineModel<string>({ required: true });
const { rows = 2 } = defineProps<{ rows?: number }>();
</script>

<template>
  <textarea v-model="model" :rows="rows" class="textarea w-full resize-none" />
</template>
