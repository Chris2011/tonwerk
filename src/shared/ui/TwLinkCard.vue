<script setup lang="ts">
import TwButton from './TwButton.vue';
import TwIcon from './TwIcon.vue';

/**
 * A card that opens a page and has buttons of its own: the title is the link, and it stretches over the whole card,
 * so a click anywhere opens it – while the buttons in `actions` sit above it and do their own thing (a button inside a
 * link is not allowed). Every card is equally tall – the title one line, the description three – and fills the
 * height it gets, the actions at the bottom. Without buttons use TwCardButton.
 */
const { title, iconSrc, description, meta, to } = defineProps<{
  title: string;
  /** An SVG icon's address (TwIcon), in the theme's primary colour, next to the title. */
  iconSrc?: string;
  description?: string;
  /** Small uppercase line under the description, e.g. a version. */
  meta?: string;
  /** Where the card leads (router link). */
  to: string;
}>();
</script>

<template>
  <div
    class="card relative h-full w-full overflow-hidden border border-base-300 bg-base-100 transition hover:-translate-y-0.5 hover:shadow-lg has-[a:focus-visible]:-translate-y-0.5 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-primary"
  >
    <!-- a picture across the top -->
    <slot name="cover" />
    <div class="card-body flex-1 items-start gap-1 p-5">
      <h3 class="mt-2 w-full font-display text-xl font-semibold">
        <TwButton variant="bare" :to="to" class="flex max-w-full items-center gap-2 text-left after:absolute after:inset-0 after:z-1">
          <TwIcon v-if="iconSrc" :src="iconSrc" class="text-primary shrink-0" /><span class="truncate">{{ title }}</span>
        </TwButton>
      </h3>
      <!-- three lines, always: every card of a list is as tall as the others; the whole text is the link's description -->
      <p v-if="description" class="line-clamp-3 min-h-[3lh] opacity-70" :title="description">{{ description }}</p>
      <p v-if="meta" class="mt-auto pt-3 text-xs font-medium tracking-wide uppercase opacity-70">{{ meta }}</p>
      <!-- above the stretched link, so its buttons can be clicked -->
      <div v-if="$slots.actions" class="relative z-10 mt-3 w-full" :class="{ 'mt-auto': !meta }">
        <slot name="actions" />
      </div>
    </div>
  </div>
</template>
