<script setup lang="ts">
import { onClickOutside, useElementBounding, useElementHover, useWindowSize } from '@vueuse/core';
import { computed, shallowRef, useId, useTemplateRef } from 'vue';
import TwButton from './TwButton.vue';

/**
 * Inline word with a dotted underline; hover shows a short explanation, a tap pins it until the
 * next tap outside, Escape or leaving the button. Without `text` it renders only the word.
 * The explanation is placed on `body` (Teleport) at a fixed position under the word, so no surrounding box
 * with `overflow: hidden` (a card) can cut it off; it stays inside the window.
 */
const { title, text } = defineProps<{ title?: string; text?: string }>();
const root = useTemplateRef<HTMLElement>('root');
const hovered = useElementHover(root);
const pinned = shallowRef(false);
const open = computed(() => hovered.value || pinned.value);
const tipId = useId();

onClickOutside(root, () => (pinned.value = false));

/** Width of the explanation (w-64) and the gap it keeps to the window's edges. */
const TIP_WIDTH = 256;
const EDGE = 16;
const word = useElementBounding(root);
const viewport = useWindowSize();
const position = computed(() => ({
  top: `${word.bottom.value + 8}px`,
  left: `${Math.max(EDGE, Math.min(word.left.value, viewport.width.value - TIP_WIDTH - EDGE))}px`,
}));
</script>

<template>
  <span ref="root" class="relative inline-block">
    <TwButton
      variant="bare"
      class="cursor-pointer underline decoration-primary decoration-dotted decoration-2 underline-offset-4"
      :aria-expanded="open"
      :aria-describedby="text && open ? tipId : undefined"
      @click="pinned = !pinned"
      @keydown.escape="pinned = false"
      @blur="pinned = false"
    >
      <slot>{{ title }}</slot>
    </TwButton>
    <Teleport to="body">
      <span
        v-if="text && open"
        :id="tipId"
        role="tooltip"
        class="fixed z-50 w-64 max-w-[calc(100vw-2rem)] rounded-box border border-base-300 bg-base-100 p-3 text-left text-sm font-normal shadow-xl"
        :style="position"
        data-testid="info-tip"
      >
        <strong v-if="title" class="mb-1 block font-display text-base">{{ title }}</strong>
        <span class="opacity-70">{{ text }}</span>
      </span>
    </Teleport>
  </span>
</template>
