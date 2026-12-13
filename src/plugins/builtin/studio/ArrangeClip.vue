<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import type { Timeline } from '@/plugin-api';
import { TwButton, wavePath } from '@/shared/ui';
import { FRAMES_PER_PEAK, nextTick, snapTick, type Grid } from '@/plugin-api';
import { LANE, reshape, type Edge, type Shape } from './arrange';

/**
 * A clip on its track: its waveform and fades. Dragged by mouse or finger, moved by the arrow keys; once chosen, its
 * edges trim it and the handles on top fade it.
 */
const { clip, lane, lanes, source, zoom, grid, timeline, label, selected, locked, muted } = defineProps<{
  clip: Readonly<Shape>;
  /** The row it is in, of how many. */
  lane: number;
  lanes: number;
  /** Its audio: rate, length and waveform; the rate is a guess until it is read. */
  source: { sampleRate: number; frames?: number; peaks?: Int16Array };
  zoom: number;
  grid: Grid;
  timeline: Timeline;
  label: string;
  selected: boolean;
  locked: boolean;
  muted: boolean;
}>();
const emit = defineEmits<{
  select: [];
  move: [startTick: number, lane: number];
  reshape: [shape: Shape];
  split: [];
  copy: [];
  remove: [];
}>();

/** Less is a shaky tap (pixels). */
const DRAG_FROM = 4;
/** shortcut: no finer waveform than this many points, enough for songs of a few minutes. */
const MAX_COLUMNS = 8000;
/** How much a key lengthens a fade (seconds). */
const FADE_STEP = 0.05;

const drag = shallowRef<{ edge?: Edge; x: number; y: number; dx: number; dy: number; moved: boolean }>();
const clampLane = (n: number) => Math.min(lanes - 1, Math.max(0, n));
const rate = computed(() => source.sampleRate);
const limits = computed(() => ({ rate: rate.value, frames: source.frames ?? clip.offsetSamples + clip.lengthSamples, grid, timeline }));

/** What it looks like – or would, let go of now. */
const shape = computed<Shape>(() => {
  const { edge, dx, moved } = drag.value ?? {};
  if (!moved) {
    return clip;
  }
  if (edge) {
    return reshape(clip, edge, dx! / zoom, limits.value);
  }
  const tick = timeline.tick(Math.max(0, timeline.ms(clip.startTick) + (dx! / zoom) * 1000));
  return { ...clip, startTick: snapTick(tick, grid, timeline) };
});
const row = computed(() => (drag.value?.moved && !drag.value.edge ? clampLane(lane + Math.round(drag.value.dy / LANE)) : lane));

const width = computed(() => Math.max(4, (shape.value.lengthSamples / rate.value) * zoom));
const columns = computed(() => Math.max(2, Math.min(MAX_COLUMNS, Math.round(width.value))));
const path = computed(
  () => source.peaks && wavePath(source.peaks, shape.value.offsetSamples, shape.value.lengthSamples, columns.value, FRAMES_PER_PEAK),
);
const fades = computed(() => {
  const { lengthSamples: length, fadeInSamples: fadeIn, fadeOutSamples: fadeOut } = shape.value;
  return {
    box: `0 0 ${length} 1`,
    // the part a fade takes away, above its line
    shade: `M0 0H${fadeIn}L0 1Z M${length - fadeOut} 0H${length}V1Z`,
    inAt: `${(fadeIn / length) * 100}%`,
    outAt: `${(1 - fadeOut / length) * 100}%`,
  };
});
const style = computed(() => ({
  left: `${(timeline.ms(shape.value.startTick) / 1000) * zoom}px`,
  top: `${row.value * LANE + 4}px`,
  width: `${width.value}px`,
  height: `${LANE - 8}px`,
}));
const handles = computed(() => selected && !locked);

function down(event: PointerEvent, edge?: Edge): void {
  const was = selected;
  emit('select');
  // a finger on a clip that is not chosen yet scrolls the page
  if (locked || event.button !== 0 || (event.pointerType === 'touch' && !was)) {
    return;
  }
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag.value = { edge, x: event.clientX, y: event.clientY, dx: 0, dy: 0, moved: false };
}
function over(event: PointerEvent): void {
  if (drag.value) {
    const { x, y, moved } = drag.value;
    const [dx, dy] = [event.clientX - x, event.clientY - y];
    drag.value = { ...drag.value, dx, dy, moved: moved || Math.hypot(dx, dy) > DRAG_FROM };
  }
}
function up(): void {
  const [next, to, edge] = [shape.value, row.value, drag.value?.edge];
  drag.value = undefined;
  if (edge) {
    if ((Object.keys(next) as (keyof Shape)[]).some((field) => next[field] !== clip[field])) {
      emit('reshape', next);
    }
  } else if (next.startTick !== clip.startTick || to !== lane) {
    emit('move', next.startTick, to);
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

/** Seconds from an edge to the next line of the grid. */
function gridStep(edge: 'start' | 'end', direction: -1 | 1): number {
  const at = timeline.ms(clip.startTick) / 1000 + (edge === 'end' ? clip.lengthSamples / rate.value : 0);
  return timeline.ms(nextTick(timeline.tick(at * 1000), direction, grid, timeline)) / 1000 - at;
}

function key(event: KeyboardEvent): void {
  const mod = event.ctrlKey || event.metaKey;
  const step = (direction: -1 | 1) => emit('move', nextTick(clip.startTick, direction, grid, timeline), lane);
  const to = (by: -1 | 1) => emit('move', clip.startTick, clampLane(lane + by));
  const edge = (which: Edge, seconds: number) => emit('reshape', reshape(clip, which, seconds, limits.value));
  const trim = (which: 'start' | 'end', direction: -1 | 1) => edge(which, gridStep(which, direction));
  const fade = event.shiftKey ? -FADE_STEP : FADE_STEP;
  const keys: Record<string, (() => void) | undefined> = mod
    ? { d: () => emit('copy') }
    : event.altKey
      ? { ArrowLeft: () => trim('start', -1), ArrowRight: () => trim('start', 1) }
      : event.shiftKey
        ? {
            ArrowLeft: () => trim('end', -1),
            ArrowRight: () => trim('end', 1),
            i: () => edge('fadeIn', fade),
            o: () => edge('fadeOut', -fade),
          }
        : {
            ArrowLeft: () => step(-1),
            ArrowRight: () => step(1),
            ArrowUp: () => to(-1),
            ArrowDown: () => to(1),
            Delete: () => emit('remove'),
            Backspace: () => emit('remove'),
            s: () => emit('split'),
            i: () => edge('fadeIn', fade),
            o: () => edge('fadeOut', -fade),
          };
  const act = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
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
    aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Alt+ArrowLeft Alt+ArrowRight Shift+ArrowLeft Shift+ArrowRight I O S Delete Control+D"
    data-testid="studio-clip"
    @pointerdown.stop="down($event)"
    @pointermove="over"
    @pointerup="up"
    @pointercancel="drag = undefined"
    @click="emit('select')"
    @keydown="key"
  >
    <svg v-if="path" class="size-full" :viewBox="`0 -1 ${columns} 2`" preserveAspectRatio="none" aria-hidden="true">
      <path :d="path" fill="currentColor" />
    </svg>
    <svg class="absolute inset-0 size-full" :viewBox="fades.box" preserveAspectRatio="none" aria-hidden="true">
      <path :d="fades.shade" class="fill-base-100/60" />
    </svg>
    <template v-if="handles">
      <span
        v-for="edge in ['start', 'end'] as const"
        :key="edge"
        class="absolute inset-y-0 w-3 cursor-ew-resize bg-primary/40 hover:bg-primary/70"
        :class="edge === 'start' ? 'start-0' : 'end-0'"
        aria-hidden="true"
        :data-testid="`studio-clip-${edge}`"
        @pointerdown.stop="down($event, edge)"
      ></span>
      <span
        v-for="edge in ['fadeIn', 'fadeOut'] as const"
        :key="edge"
        class="absolute top-0 size-4 -translate-x-1/2 cursor-ew-resize rounded-full border-2 border-base-100 bg-primary"
        :style="{ left: edge === 'fadeIn' ? fades.inAt : fades.outAt }"
        aria-hidden="true"
        :data-testid="`studio-clip-${edge}`"
        @pointerdown.stop="down($event, edge)"
      ></span>
    </template>
  </TwButton>
</template>
