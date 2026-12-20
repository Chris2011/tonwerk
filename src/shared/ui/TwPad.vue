<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue';
import TwRange from './TwRange.vue';

/**
 * A field to set two things at once by one point: `x` from left to right, `y` from bottom to top (0 … 1). `change` comes
 * when the point is let go of. For the keyboard and screen readers it is two sliders.
 */
const x = defineModel<number>('x', { required: true });
const y = defineModel<number>('y', { required: true });
const { xLabel, yLabel, left, right, bottom, top } = defineProps<{
  /** What each axis sets, for screen readers. */
  xLabel: string;
  yLabel: string;
  /** The words at the ends of the axes. */
  left: string;
  right: string;
  bottom: string;
  top: string;
}>();
const emit = defineEmits<{ change: [] }>();

const field = useTemplateRef<HTMLElement>('field');
const dragging = shallowRef(false);
const within = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100) / 100;

function follow(event: PointerEvent): void {
  if (dragging.value) {
    const box = field.value!.getBoundingClientRect();
    x.value = within((event.clientX - box.left) / box.width);
    y.value = within(1 - (event.clientY - box.top) / box.height);
  }
}
function down(event: PointerEvent): void {
  if (event.button === 0) {
    dragging.value = true;
    field.value!.setPointerCapture(event.pointerId);
    follow(event);
  }
}
function up(): void {
  if (dragging.value) {
    dragging.value = false;
    emit('change');
  }
}
</script>

<template>
  <div
    ref="field"
    class="relative aspect-square w-full cursor-crosshair touch-none rounded-box border border-base-300 bg-base-200 select-none focus-within:ring-2 focus-within:ring-primary"
    @pointerdown="down"
    @pointermove="follow"
    @pointerup="up"
    @pointercancel="up"
  >
    <span class="absolute inset-x-0 top-2 text-center text-xs opacity-70" aria-hidden="true">{{ top }}</span>
    <span class="absolute inset-x-0 bottom-2 text-center text-xs opacity-70" aria-hidden="true">{{ bottom }}</span>
    <span class="absolute start-2 top-1/2 -translate-y-1/2 text-xs opacity-70" aria-hidden="true">{{ left }}</span>
    <span class="absolute end-2 top-1/2 -translate-y-1/2 text-xs opacity-70" aria-hidden="true">{{ right }}</span>
    <span
      class="absolute size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-base-100 bg-primary shadow"
      :style="{ left: `${x * 100}%`, top: `${(1 - y) * 100}%` }"
      aria-hidden="true"
    ></span>
    <TwRange v-model="x" class="sr-only" :min="0" :max="1" :step="0.05" :label="xLabel" @change="emit('change')" />
    <TwRange v-model="y" class="sr-only" :min="0" :max="1" :step="0.05" :label="yLabel" @change="emit('change')" />
  </div>
</template>
