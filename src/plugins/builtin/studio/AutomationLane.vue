<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { AUTOMATION_RANGE, nextTick, snapTick, type AutomationTarget, type Grid, type Timeline } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import { LANE } from './arrange';

type Point = { tick: number; value: number };

/** The line of a track's volume or pan over its row: press to add a point, drag to move it, keys for all of it. */
const { points, target, lane, zoom, width, timeline, grid, name } = defineProps<{
  points: readonly Point[];
  target: AutomationTarget;
  lane: number;
  zoom: number;
  /** Seconds shown. */
  width: number;
  timeline: Timeline;
  grid: Grid;
  name: string;
}>();
const emit = defineEmits<{ change: [points: Point[]] }>();
const { t } = useI18n();

const PAD = 6;
const HEIGHT = LANE - 2 * PAD;
const [low, high] = AUTOMATION_RANGE[target];
/** A key moves a value this much. */
const STEP = target === 'volume' ? 1 : 0.05;

const draft = shallowRef<Point[]>();
const shown = computed(() => draft.value ?? points.map((p) => ({ ...p })));
const x = (tick: number) => (timeline.ms(tick) / 1000) * zoom;
const y = (value: number) => PAD + (1 - (value - low) / (high - low)) * HEIGHT;
const valueOf = (py: number) => Math.round((low + (1 - (py - PAD) / HEIGHT) * (high - low)) / (STEP / 2)) * (STEP / 2);
const clamp = (v: number) => Math.min(high, Math.max(low, v));
/** Through every point, held flat before the first and after the last. */
const line = computed(() => {
  const all = shown.value;
  if (!all.length) {
    return '';
  }
  const inner = all.map((p) => `${x(p.tick)},${y(p.value)}`);
  return [`0,${y(all[0]!.value)}`, ...inner, `${width * zoom},${y(all.at(-1)!.value)}`].join(' ');
});
const text = (v: number) =>
  target === 'volume'
    ? v <= low
      ? '−∞ dB'
      : `${v.toFixed(1)} dB`
    : v === 0
      ? t('studio.automation.centre')
      : `${Math.round(Math.abs(v) * 100)} % ${t(v < 0 ? 'studio.automation.left' : 'studio.automation.right')}`;

let drag: { index: number; box: DOMRect; moved: boolean } | undefined;

function place(event: PointerEvent, box: DOMRect): Point {
  const tick = snapTick(timeline.tick(Math.max(0, (event.clientX - box.left) / zoom) * 1000), grid, timeline);
  return { tick, value: clamp(valueOf(event.clientY - box.top)) };
}

/** A press on the line's row adds a point there. */
function press(event: PointerEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const point = place(event, box);
  const next = [...shown.value, point].sort((a, b) => a.tick - b.tick);
  draft.value = next;
  grab(event, next.indexOf(point), box);
}
function grab(event: PointerEvent, index: number, box?: DOMRect): void {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag = { index, box: box ?? (event.currentTarget as HTMLElement).parentElement!.getBoundingClientRect(), moved: false };
}
function move(event: PointerEvent): void {
  if (!drag) {
    return;
  }
  drag.moved = true;
  const all = [...(draft.value ?? shown.value)];
  all[drag.index] = place(event, drag.box);
  draft.value = all;
}
function release(): void {
  if (draft.value) {
    emit(
      'change',
      [...draft.value].sort((a, b) => a.tick - b.tick),
    );
  }
  draft.value = undefined;
  drag = undefined;
}

function key(event: KeyboardEvent, index: number): void {
  const all = shown.value.map((p) => ({ ...p }));
  const point = all[index]!;
  const acts: Record<string, (() => void) | undefined> = {
    ArrowUp: () => (point.value = clamp(point.value + STEP)),
    ArrowDown: () => (point.value = clamp(point.value - STEP)),
    ArrowLeft: () => (point.tick = nextTick(point.tick, -1, grid, timeline)),
    ArrowRight: () => (point.tick = nextTick(point.tick, 1, grid, timeline)),
    Delete: () => all.splice(index, 1),
    Backspace: () => all.splice(index, 1),
  };
  const act = acts[event.key];
  if (act) {
    event.preventDefault();
    event.stopPropagation();
    act();
    emit(
      'change',
      all.sort((a, b) => a.tick - b.tick),
    );
  }
}
</script>

<template>
  <div
    class="pointer-events-auto absolute inset-x-0 z-20 cursor-crosshair bg-base-100/40"
    :style="{ top: `${lane * LANE}px`, height: `${LANE}px` }"
    data-testid="studio-automation"
    @pointerdown.stop="press"
    @pointermove="move"
    @pointerup="release"
    @pointercancel="release"
  >
    <svg class="pointer-events-none absolute inset-0 size-full overflow-visible text-accent" aria-hidden="true">
      <line x1="0" :y1="y(0)" :x2="width * zoom" :y2="y(0)" class="stroke-base-content/20" stroke-dasharray="4 4" />
      <polyline v-if="line" :points="line" fill="none" stroke="currentColor" stroke-width="2" />
    </svg>
    <TwButton
      v-for="(point, i) in shown"
      :key="i"
      variant="bare"
      class="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-base-100 bg-accent"
      :style="{ left: `${x(point.tick)}px`, top: `${y(point.value)}px` }"
      :aria-label="t('studio.automation.point', { name, value: text(point.value) })"
      aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight Delete"
      data-testid="studio-automation-point"
      @pointerdown.stop="grab($event, i)"
      @pointermove="move"
      @pointerup="release"
      @keydown="key($event, i)"
    ></TwButton>
  </div>
</template>
