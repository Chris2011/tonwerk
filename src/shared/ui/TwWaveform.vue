<script setup lang="ts">
import { computed } from 'vue';
import { wavePath } from './waveform';

/** A waveform filling its box, in the current text colour: the part `offset` … `offset + length` (frames) of a recording. */
const {
  peaks,
  offset,
  length,
  columns = 800,
  framesPerPeak = 256,
} = defineProps<{
  peaks: Int16Array;
  offset: number;
  length: number;
  /** How many points across – about its width in pixels. */
  columns?: number;
  framesPerPeak?: number;
}>();
const cols = computed(() => Math.max(2, Math.round(columns)));
const path = computed(() => wavePath(peaks, offset, length, cols.value, framesPerPeak));
</script>

<template>
  <svg class="size-full" :viewBox="`0 -1 ${cols} 2`" preserveAspectRatio="none" aria-hidden="true">
    <path :d="path" fill="currentColor" />
  </svg>
</template>
