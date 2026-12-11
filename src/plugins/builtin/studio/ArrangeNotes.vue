<script setup lang="ts">
import { computed } from 'vue';
import type { Timeline } from '@/plugin-api';
import { LANE } from './arrange';

/** A clip of notes on its track, as a small picture of them: higher notes higher up. Editing comes with the piano roll. */
const { clip, lane, zoom, timeline, muted } = defineProps<{
  clip: {
    readonly startTick: number;
    readonly lengthTicks: number;
    readonly notes: readonly { readonly tick: number; readonly durationTicks: number; readonly pitch: number }[];
  };
  lane: number;
  zoom: number;
  timeline: Timeline;
  muted: boolean;
}>();

const seconds = (tick: number) => timeline.ms(tick) / 1000;
const style = computed(() => {
  const start = seconds(clip.startTick);
  return {
    left: `${start * zoom}px`,
    top: `${lane * LANE + 4}px`,
    width: `${Math.max(4, (seconds(clip.startTick + clip.lengthTicks) - start) * zoom)}px`,
    height: `${LANE - 8}px`,
  };
});
/** Each note as a bar: time across, pitch up, in a box of the clip's length and its lowest to highest note. */
const bars = computed(() => {
  const pitches = clip.notes.map((n) => n.pitch);
  const [low, high] = [Math.min(...pitches), Math.max(...pitches)];
  const rows = high - low + 1;
  return clip.notes.map((n) => ({
    x: n.tick / clip.lengthTicks,
    y: (high - n.pitch) / rows,
    w: Math.min(n.durationTicks, clip.lengthTicks - n.tick) / clip.lengthTicks,
    h: 1 / rows,
  }));
});
</script>

<template>
  <div
    class="absolute overflow-hidden rounded-md border border-secondary/60 bg-secondary/20 text-secondary"
    :class="{ 'opacity-40': muted }"
    :style="style"
    data-testid="studio-notes"
  >
    <svg class="size-full p-1" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
      <rect v-for="(bar, i) in bars" :key="i" :x="bar.x" :y="bar.y" :width="bar.w" :height="Math.max(bar.h, 0.03)" fill="currentColor" />
    </svg>
  </div>
</template>
