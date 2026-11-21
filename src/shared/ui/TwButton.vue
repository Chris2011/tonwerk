<script setup lang="ts">
import { computed } from 'vue';

/**
 * The one button of the library: every other clickable component builds on it.
 * With `to` it renders a router link, with `href` a plain link – same look.
 * `variant="bare"` keeps only the element (button or link) without the `btn` look, for clickable
 * things that look different (card, menu row, text link). For icon-only buttons use TwIconButton.
 */
const {
  variant = 'default',
  size = 'md',
  block = false,
  square = false,
  to,
  href,
} = defineProps<{
  variant?: 'default' | 'primary' | 'ghost' | 'outline' | 'bare';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  block?: boolean;
  /** Same width as height, e.g. for a single icon. */
  square?: boolean;
  to?: string;
  href?: string;
}>();

// Full class names so Tailwind finds them when scanning.
const VARIANTS = { default: '', primary: 'btn-primary', ghost: 'btn-ghost', outline: 'btn-outline' } as const;
const SIZES = { xs: 'btn-xs', sm: 'btn-sm', md: '', lg: 'btn-lg' } as const;

const classes = computed(() =>
  variant === 'bare' ? [] : ['btn', VARIANTS[variant], SIZES[size], block && 'btn-block', square && 'btn-square'],
);
</script>

<template>
  <RouterLink v-if="to" :to="to" :class="classes"><slot /></RouterLink>
  <a v-else-if="href" :href="href" :class="classes"><slot /></a>
  <button v-else type="button" :class="classes"><slot /></button>
</template>
