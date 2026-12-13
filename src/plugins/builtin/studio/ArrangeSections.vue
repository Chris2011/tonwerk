<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Timeline } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import { dropAt } from './sections';

interface Part {
  id: string;
  name: string;
  startTick: number;
  endTick: number;
}
/** The parts of the song in a row under the ruler: dragged or moved by the arrow keys a bar at a time, chosen by a tap. */
const { parts, zoom, timeline, chosen, locked } = defineProps<{
  parts: readonly Part[];
  zoom: number;
  timeline: Timeline;
  chosen?: string;
  locked: boolean;
}>();
const emit = defineEmits<{ choose: [id: string]; move: [id: string, toBar: number]; copy: [id: string]; remove: [id: string] }>();
const { t } = useI18n();

/** Less is a shaky tap (pixels). */
const DRAG_FROM = 4;

const bars = computed(() => parts.map((p) => ({ id: p.id, start: timeline.bar(p.startTick), end: timeline.bar(p.endTick) })));
const drag = shallowRef<{ id: string; x: number; dx: number; moved: boolean }>();
const px = (tick: number) => (timeline.ms(tick) / 1000) * zoom;
const style = (part: Part) => ({
  left: `${px(part.startTick) + (drag.value?.id === part.id && drag.value.moved ? drag.value.dx : 0)}px`,
  width: `${px(part.endTick) - px(part.startTick)}px`,
});
/** The bar nearest to a place in the row. */
function barAt(x: number): number {
  const tick = timeline.tick((Math.max(0, x) / zoom) * 1000);
  const bar = timeline.bar(tick);
  return tick - timeline.barStart(bar) > timeline.barStart(bar + 1) - tick ? bar + 1 : bar;
}
function moveTo(id: string, to: number): void {
  const part = bars.value.find((p) => p.id === id)!;
  const toBar = dropAt(bars.value, part, to);
  if (toBar !== undefined) {
    emit('move', id, toBar);
  }
}

function down(event: PointerEvent, part: Part): void {
  const was = chosen === part.id;
  emit('choose', part.id);
  // a finger on a part that is not chosen yet scrolls the page
  if (locked || event.button !== 0 || (event.pointerType === 'touch' && !was)) {
    return;
  }
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  drag.value = { id: part.id, x: event.clientX, dx: 0, moved: false };
}
function over(event: PointerEvent): void {
  if (drag.value) {
    const dx = event.clientX - drag.value.x;
    drag.value = { ...drag.value, dx, moved: drag.value.moved || Math.abs(dx) > DRAG_FROM };
  }
}
function up(part: Part): void {
  const done = drag.value;
  drag.value = undefined;
  if (done?.moved) {
    moveTo(part.id, barAt(px(part.startTick) + done.dx));
  }
}
function key(event: KeyboardEvent, part: Part): void {
  const start = timeline.bar(part.startTick);
  const end = timeline.bar(part.endTick);
  const length = end - start;
  // past a whole part next to it, or a bar
  const next = bars.value.find((p) => p.start === end);
  const before = bars.value.find((p) => p.end === start);
  const mod = event.ctrlKey || event.metaKey;
  const keys: Record<string, (() => void) | undefined> = mod
    ? { d: () => emit('copy', part.id) }
    : {
        ArrowLeft: () => moveTo(part.id, before ? before.start : start - 1),
        ArrowRight: () => moveTo(part.id, start + (next ? next.end - next.start : 1)),
        Delete: () => emit('remove', part.id),
        Backspace: () => emit('remove', part.id),
      };
  const act = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (act && !locked && length > 0) {
    event.preventDefault();
    emit('choose', part.id);
    act();
  }
}
</script>

<template>
  <div class="relative border-b border-base-300" data-testid="studio-parts">
    <span v-if="!parts.length" class="absolute inset-y-0 start-2 text-xs leading-7 opacity-50">{{ t('studio.parts.empty') }}</span>
    <TwButton
      v-for="part in parts"
      :key="part.id"
      variant="bare"
      class="absolute inset-y-0.5 cursor-grab truncate rounded-md border border-secondary/60 bg-secondary/20 px-2 text-start text-xs"
      :class="{ 'z-10 touch-none border-secondary ring-2 ring-secondary': part.id === chosen, 'cursor-grabbing': drag?.moved }"
      :style="style(part)"
      :aria-label="t('studio.parts.label', { name: part.name, from: timeline.bar(part.startTick) + 1, to: timeline.bar(part.endTick) })"
      :aria-pressed="part.id === chosen"
      aria-keyshortcuts="ArrowLeft ArrowRight Delete Control+D"
      data-testid="studio-part"
      @pointerdown.stop="down($event, part)"
      @pointermove="over"
      @pointerup="up(part)"
      @pointercancel="drag = undefined"
      @click="emit('choose', part.id)"
      @keydown="key($event, part)"
      >{{ part.name }}</TwButton
    >
  </div>
</template>
