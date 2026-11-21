<script setup lang="ts">
import { onClickOutside, useElementHover } from '@vueuse/core';
import { computed, shallowRef, useId, useTemplateRef } from 'vue';
import TwButton from './TwButton.vue';

/**
 * Inline word with a dotted underline; hover shows a short explanation, a tap pins it until the
 * next tap outside, Escape or leaving the button. Without `text` it renders only the word.
 */
const { title, text } = defineProps<{ title?: string; text?: string }>();
const root = useTemplateRef<HTMLElement>('root');
const hovered = useElementHover(root);
const pinned = shallowRef(false);
const open = computed(() => hovered.value || pinned.value);
const tipId = useId();

onClickOutside(root, () => (pinned.value = false));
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
    <span
      v-if="text && open"
      :id="tipId"
      role="tooltip"
      class="absolute top-full left-0 z-40 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-box border border-base-300 bg-base-100 p-3 text-left text-sm font-normal shadow-xl"
    >
      <strong v-if="title" class="mb-1 block font-display text-base">{{ title }}</strong>
      <span class="opacity-70">{{ text }}</span>
    </span>
  </span>
</template>
