<script setup lang="ts">
import TwButton from './TwButton.vue';
import TwCard from './TwCard.vue';

/** The one big next step of a page: what it is, and the page's main button – a link with `to`, else listen to `go`. */
const { label, icon, title, text, action, to } = defineProps<{
  /** Small line above the title: "Start here", "Continue". */
  label: string;
  /** Emoji or short symbol, decorative. */
  icon: string;
  title: string;
  text?: string;
  /** The button's text. */
  action: string;
  to?: string;
}>();
const emit = defineEmits<{ go: [] }>();
</script>

<template>
  <TwCard as="section" class="border-2 border-primary">
    <div class="flex flex-wrap items-center gap-4">
      <span class="text-5xl" aria-hidden="true">{{ icon }}</span>
      <div class="min-w-48 flex-1">
        <p class="text-sm font-medium text-primary">{{ label }}</p>
        <h2 class="font-display text-2xl font-semibold">{{ title }}</h2>
        <p v-if="text" class="opacity-70">{{ text }}</p>
      </div>
      <TwButton variant="primary" size="lg" class="w-full sm:w-auto" :to="to" data-testid="start-go" @click="to || emit('go')">
        {{ action }}
      </TwButton>
    </div>
  </TwCard>
</template>
