<script setup lang="ts">
import { computed } from 'vue';
import { nextTick, type Grid, type Timeline } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import { LANE } from './arrange';

/** A clip of notes on its track, as a small picture of them: chosen with a tap, opened with a double tap, moved by keys. */
const { clip, lane, zoom, timeline, grid, label, selected, locked, muted } = defineProps<{
  clip: {
    readonly name?: string;
    readonly startTick: number;
    readonly lengthTicks: number;
    readonly notes: readonly { readonly tick: number; readonly durationTicks: number; readonly pitch: number }[];
  };
  lane: number;
  zoom: number;
  timeline: Timeline;
  grid: Grid;
  label: string;
  selected: boolean;
  locked: boolean;
  muted: boolean;
}>();
const emit = defineEmits<{ select: []; open: []; move: [startTick: number]; copy: []; remove: [] }>();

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

function key(event: KeyboardEvent): void {
  const mod = event.ctrlKey || event.metaKey;
  const keys: Record<string, (() => void) | undefined> = mod
    ? { d: () => emit('copy') }
    : {
        ArrowLeft: () => emit('move', nextTick(clip.startTick, -1, grid, timeline)),
        ArrowRight: () => emit('move', nextTick(clip.startTick, 1, grid, timeline)),
        Delete: () => emit('remove'),
        Backspace: () => emit('remove'),
        Enter: () => emit('open'),
      };
  const act = keys[event.key];
  if (act && !locked) {
    event.preventDefault();
    event.stopPropagation();
    emit('select');
    act();
  }
}
</script>

<template>
  <TwButton
    variant="bare"
    class="pointer-events-auto absolute overflow-hidden rounded-md border border-secondary/60 bg-secondary/20 text-secondary"
    :class="{ 'z-10 border-secondary ring-2 ring-secondary': selected, 'opacity-40': muted }"
    :style="style"
    :aria-label="label"
    :aria-pressed="selected"
    aria-keyshortcuts="ArrowLeft ArrowRight Enter Delete Control+D"
    data-testid="studio-notes"
    @pointerdown.stop="emit('select')"
    @click="emit('select')"
    @dblclick="emit('open')"
    @keydown="key"
  >
    <svg class="size-full p-1" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
      <rect v-for="(bar, i) in bars" :key="i" :x="bar.x" :y="bar.y" :width="bar.w" :height="Math.max(bar.h, 0.03)" fill="currentColor" />
    </svg>
    <span v-if="clip.name" class="absolute left-1 top-0 text-xs font-semibold" aria-hidden="true">{{ clip.name }}</span>
  </TwButton>
</template>
