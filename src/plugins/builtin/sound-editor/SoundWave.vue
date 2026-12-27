<script setup lang="ts">
import { computedAsync, useElementSize, useRafFn } from '@vueuse/core';
import { computed, shallowRef, useTemplateRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { FRAMES_PER_PEAK, type PluginContext } from '@/plugin-api';
import { TwButton, TwIconButton, TwRange, TwWaveform } from '@/shared/ui';
import type { Editor } from './editor';
import { readPieces } from './pieces';
import { formatTime } from './time';
import { fromPeaks, fromSamples } from './wave';

/** The waveform of the sound: a drag marks a part, a tap a place; closer and further away, down to the samples. */
const { ctx, editor } = defineProps<{ ctx: PluginContext; editor: Editor }>();
const { t } = useI18n();
const { sound, marked, length, playback } = editor;
const { store } = ctx.services.get('audio');

/** Closest look, in frames. */
const CLOSEST = 64;
/** An end of what is marked is grabbed this near to it (pixels): with a mouse, with a finger. */
const GRAB = { mouse: 6, touch: 22 };

const box = useTemplateRef('box');
const { width } = useElementSize(box);
/** Frames shown; all of them while it is as long as the sound. */
const wanted = shallowRef(Infinity);
const span = computed(() => Math.max(1, Math.min(wanted.value, length.value)));
const start = shallowRef(0);
const from = computed(() => Math.max(0, Math.min(start.value, length.value - span.value)));
const zoomed = computed(() => span.value < length.value);

function zoom(by: number): void {
  const { from: a, to: b } = marked.value;
  const next = Math.max(CLOSEST, span.value * by);
  // what is marked stays in the middle, if it is in sight – its beginning, when it no longer fits
  const inSight = b >= from.value && a <= from.value + span.value;
  const middle = !inSight ? from.value + span.value / 2 : b - a > next ? a : (a + b) / 2;
  start.value = Math.round(Math.max(0, middle - next / 2));
  wanted.value = next >= length.value ? Infinity : Math.round(next);
}

const peaks = new Map<string, Int16Array>();
const wave = computedAsync(async () => {
  const now = sound.value;
  const view = { from: from.value, length: span.value, columns: Math.max(2, Math.min(span.value, Math.round(width.value) || 800)) };
  if (!now || !length.value) {
    return undefined;
  }
  if (view.length / view.columns < FRAMES_PER_PEAK * 2) {
    const samples = await readPieces(now.pieces, now.channels, view.from, view.length, store.read);
    return { peaks: fromSamples(samples, view.columns), columns: view.columns };
  }
  for (const { sourceId } of now.pieces) {
    if (sourceId && !peaks.has(sourceId)) {
      peaks.set(sourceId, await store.peaks(sourceId));
    }
  }
  return { peaks: fromPeaks(now.pieces, (id) => peaks.get(id), { ...view, framesPerPeak: FRAMES_PER_PEAK }), columns: view.columns };
});

const head = shallowRef<number>();
useRafFn(() => {
  head.value = playback.position();
  // the page turns with the red line
  if (head.value !== undefined && zoomed.value && !anchor.value && (head.value < from.value || head.value >= from.value + span.value)) {
    start.value = head.value;
  }
});

/** The end that stays while the other is moved. */
const anchor = shallowRef<{ frame: number }>();
const frameAt = (x: number) => {
  const rect = box.value!.getBoundingClientRect();
  return from.value + ((x - rect.left) / rect.width) * span.value;
};
function down(event: PointerEvent): void {
  if (event.button !== 0) {
    return;
  }
  box.value!.setPointerCapture(event.pointerId);
  const { from: a, to: b } = marked.value;
  const at = frameAt(event.clientX);
  const near = ((event.pointerType === 'mouse' ? GRAB.mouse : GRAB.touch) * span.value) / Math.max(1, width.value);
  if (event.shiftKey) {
    anchor.value = { frame: Math.abs(at - a) < Math.abs(at - b) ? b : a };
  } else if (b > a && Math.min(Math.abs(at - a), Math.abs(at - b)) < near) {
    anchor.value = { frame: Math.abs(at - a) < Math.abs(at - b) ? b : a };
    return;
  } else {
    anchor.value = { frame: at };
  }
  editor.mark(anchor.value.frame, at);
}
function move(event: PointerEvent): void {
  if (anchor.value) {
    editor.mark(anchor.value.frame, frameAt(event.clientX));
  }
}

/** The end the arrow keys move while Shift is held. */
let fixed: number | undefined;
function key(event: KeyboardEvent): void {
  const { from: a, to: b } = marked.value;
  const small = Math.max(1, span.value / 100);
  const free = fixed === b ? a : b;
  const to = { ArrowLeft: free - small, ArrowRight: free + small, Home: 0, End: length.value }[event.key];
  if (to === undefined || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  event.preventDefault();
  if (event.shiftKey) {
    fixed = fixed === a || fixed === b ? fixed : a;
    editor.mark(fixed, to);
  } else {
    fixed = undefined;
    editor.mark(to);
  }
  if (to < from.value || to > from.value + span.value) {
    start.value = Math.round(to - span.value / 2);
  }
}

watch(
  () => sound.value?.pieces[0]?.sourceId,
  () => !length.value && (wanted.value = Infinity),
);
const seconds = (frames: number) => frames / (sound.value?.sampleRate ?? 1);
const left = (frame: number) => `${((frame - from.value) / span.value) * 100}%`;
const markedStyle = computed(() => ({
  left: left(marked.value.from),
  width: `${((marked.value.to - marked.value.from) / span.value) * 100}%`,
}));
const said = computed(() => {
  const { from: a, to: b } = marked.value;
  const time = { from: formatTime(seconds(a)), to: formatTime(seconds(b)) };
  return b > a ? t('sound-editor.marked', time) : time.from;
});
</script>

<template>
  <div class="space-y-2">
    <div
      ref="box"
      class="relative h-40 cursor-text touch-pan-y overflow-hidden rounded-xl bg-base-200 text-primary sm:h-52"
      role="slider"
      tabindex="0"
      :aria-label="t('sound-editor.wave')"
      :aria-valuemin="0"
      :aria-valuemax="Math.round(seconds(length))"
      :aria-valuenow="Math.round(seconds(marked.from))"
      :aria-valuetext="said"
      data-testid="sound-wave"
      @selectstart.prevent
      @pointerdown="down"
      @pointermove="move"
      @pointerup="anchor = undefined"
      @pointercancel="anchor = undefined"
      @keydown="key"
    >
      <TwWaveform v-if="wave" :peaks="wave.peaks" :offset="0" :length="wave.columns" :columns="wave.columns" :frames-per-peak="1" />
      <div
        class="pointer-events-none absolute inset-y-0 border-x-2 border-base-content bg-primary/25"
        :style="markedStyle"
        data-testid="sound-marked"
      />
      <div
        v-if="head !== undefined"
        class="pointer-events-none absolute inset-y-0 w-0.5 bg-error"
        :style="{ left: left(head) }"
        data-testid="sound-head"
      />
    </div>
    <TwRange
      v-if="zoomed"
      v-model="start"
      :min="0"
      :max="Math.max(1, length - span)"
      :label="t('sound-editor.scroll')"
      data-testid="sound-scroll"
    />
    <div class="flex flex-wrap items-center gap-2">
      <p class="me-auto text-sm tabular-nums opacity-70" data-testid="sound-times">
        {{ said }} · {{ t('sound-editor.length', { time: formatTime(seconds(length)) }) }}
      </p>
      <TwButton v-if="zoomed" size="sm" variant="ghost" data-testid="sound-zoom-all" @click="wanted = Infinity">
        {{ t('sound-editor.zoomAll') }}
      </TwButton>
      <TwIconButton :label="t('sound-editor.zoomOut')" size="sm" :disabled="!zoomed" @click="zoom(2)">−</TwIconButton>
      <TwIconButton :label="t('sound-editor.zoomIn')" size="sm" :disabled="span <= CLOSEST" data-testid="sound-zoom-in" @click="zoom(0.5)"
        >+</TwIconButton
      >
    </div>
  </div>
</template>
