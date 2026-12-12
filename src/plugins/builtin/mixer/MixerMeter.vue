<script setup lang="ts">
import { computed } from 'vue';
import { meterAt } from './levels';

/** A level as a bar from the floor up, with a line where it was highest; red above full scale. */
const { db, held } = defineProps<{ db: number; held: number }>();
const fill = computed(() => `${meterAt(db) * 100}%`);
const line = computed(() => `${meterAt(held) * 100}%`);
</script>

<template>
  <div class="relative h-40 w-2 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
    <div
      class="absolute inset-x-0 bottom-0"
      :class="db > 0 ? 'bg-error' : db > -6 ? 'bg-warning' : 'bg-success'"
      :style="{ height: fill }"
    ></div>
    <div class="absolute inset-x-0 h-0.5" :class="held > 0 ? 'bg-error' : 'bg-base-content'" :style="{ bottom: line }"></div>
  </div>
</template>
