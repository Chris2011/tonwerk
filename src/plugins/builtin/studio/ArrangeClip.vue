<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import type { Timeline } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import { LANE, nextTick, snapTick, wavePath, type Grid } from './arrange';

/** A clip on its track: its waveform, dragged by mouse or finger, moved by the arrow keys. */
const { clip, lane, lanes, seconds, zoom, grid, timeline, peaks, label, selected, locked, muted } = defineProps<{
  clip: { readonly startTick: number; readonly offsetSamples: number; readonly lengthSamples: number };
  /** The row it is in, of how many. */
  lane: number;
  lanes: number;
  seconds: number;
  zoom: number;
  grid: Grid;
  timeline: Timeline;
  peaks?: Int16Array;
  label: string;
  selected: boolean;
  locked: boolean;
  muted: boolean;
}>();
const emit = defineEmits<{ select: []; move: [startTick: number, lane: number]; split: []; copy: []; remove: [] }>();

/** Less is a shaky tap (pixels). */
const DRAG_FROM = 4;
/** shortcut: no finer waveform than this many points, enough for songs of a few minutes. */
const MAX_COLUMNS = 8000;

const width = computed(() => Math.max(4, seconds * zoom));
const columns = computed(() => Math.max(2, Math.min(MAX_COLUMNS, Math.round(width.value))));
const path = computed(() => peaks && wavePath(peaks, clip.offsetSamples, clip.lengthSamples, columns.value));

const drag = shallowRef<{ x: number; y: number; dx: number; dy: number; moved: boolean }>();
const clampLane = (n: number) => Math.min(lanes - 1, Math.max(0, n));
/** Where it is – or would be, let go of now. */
const place = computed(() => {
  if (!drag.value?.moved) {
    return { tick: clip.startTick, lane };
  }
  const tick = timeline.tick(Math.max(0, timeline.ms(clip.startTick) + (drag.value.dx / zoom) * 1000));
  return { tick: snapTick(tick, grid, timeline), lane: clampLane(lane + Math.round(drag.value.dy / LANE)) };
});
const style = computed(() => ({
  left: `${(timeline.ms(place.value.tick) / 1000) * zoom}px`,
  top: `${place.value.lane * LANE + 4}px`,
  width: `${width.value}px`,
  height: `${LANE - 8}px`,
}));

function down(event: PointerEvent): void {
  const was = selected;
  emit('select');
  // a finger on a clip that is not chosen yet scrolls the page
  if (locked || event.button !== 0 || (event.pointerType === 'touch' && !was)) {
    return;
  }
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag.value = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false };
}
function over(event: PointerEvent): void {
  if (drag.value) {
    const { x, y, moved } = drag.value;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    drag.value = { x, y, dx, dy, moved: moved || Math.hypot(dx, dy) > DRAG_FROM };
  }
}
function up(): void {
  const { tick, lane: to } = place.value;
  drag.value = undefined;
  if (tick !== clip.startTick || to !== lane) {
    emit('move', tick, to);
  }
}

// Another row is another place in the page, and moving there takes the focus away: the next key would miss it.
let keyed: HTMLElement | undefined;
watch(
  () => lane,
  () => {
    keyed?.focus();
    keyed = undefined;
  },
  { flush: 'post' },
);

function key(event: KeyboardEvent): void {
  const mod = event.ctrlKey || event.metaKey;
  const step = (direction: -1 | 1) => emit('move', nextTick(clip.startTick, direction, grid, timeline), lane);
  const to = (by: -1 | 1) => emit('move', clip.startTick, clampLane(lane + by));
  const keys: Record<string, (() => void) | undefined> = mod
    ? { d: () => emit('copy') }
    : {
        ArrowLeft: () => step(-1),
        ArrowRight: () => step(1),
        ArrowUp: () => to(-1),
        ArrowDown: () => to(1),
        Delete: () => emit('remove'),
        Backspace: () => emit('remove'),
        s: () => emit('split'),
      };
  const act = keys[event.key];
  if (act && !locked) {
    event.preventDefault();
    event.stopPropagation();
    emit('select');
    keyed = event.currentTarget as HTMLElement;
    act();
  }
}
</script>

<template>
  <TwButton
    variant="bare"
    class="pointer-events-auto absolute cursor-grab overflow-hidden rounded-md border border-primary/60 bg-primary/20 text-primary"
    :class="{ 'z-10 touch-none border-primary ring-2 ring-primary': selected, 'opacity-40': muted, 'cursor-grabbing': drag?.moved }"
    :style="style"
    :aria-label="label"
    :aria-pressed="selected"
    data-testid="studio-clip"
    @pointerdown.stop="down"
    @pointermove="over"
    @pointerup="up"
    @pointercancel="drag = undefined"
    @click="emit('select')"
    @keydown="key"
  >
    <svg v-if="path" class="size-full" :viewBox="`0 -1 ${columns} 2`" preserveAspectRatio="none" aria-hidden="true">
      <path :d="path" fill="currentColor" />
    </svg>
  </TwButton>
</template>
