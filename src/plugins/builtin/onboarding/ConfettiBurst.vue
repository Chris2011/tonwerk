<script setup lang="ts">
import { usePreferredReducedMotion } from '@vueuse/core';
import { onMounted, useTemplateRef } from 'vue';

/**
 * A short burst of confetti over its parent (which needs `relative`): theme colours, decorative, flown with the
 * Web Animations API. People who asked for less motion get no burst – the words say it all.
 */
const COLOURS = ['bg-primary', 'bg-secondary', 'bg-accent', 'bg-success', 'bg-warning', 'bg-info'] as const;
const COUNT = 36;
const PIECES = Array.from({ length: COUNT }, (_, i) => ({
  colour: COLOURS[i % COLOURS.length],
  // Spread evenly around, with a little jitter that stays the same on every render.
  angle: (i / COUNT) * 360 + ((i * 37) % 17),
  distance: 90 + ((i * 53) % 70),
  delay: (i % 6) * 30,
}));

const root = useTemplateRef<HTMLElement>('root');
const motion = usePreferredReducedMotion();
onMounted(() => {
  if (motion.value === 'reduce') {
    return;
  }
  root.value?.querySelectorAll<HTMLElement>('[data-piece]').forEach((el, i) => {
    const { angle, distance, delay } = PIECES[i]!;
    el.animate(
      [
        { transform: `rotate(${angle}deg) translateY(0) rotate(0deg)`, opacity: 1 },
        { transform: `rotate(${angle}deg) translateY(-${distance}px) rotate(540deg)`, opacity: 0 },
      ],
      { duration: 1400, delay, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' },
    );
  });
});
</script>

<template>
  <div ref="root" class="pointer-events-none absolute inset-0" aria-hidden="true" data-testid="confetti">
    <span
      v-for="(piece, i) in PIECES"
      :key="i"
      data-piece
      class="absolute top-1/2 left-1/2 h-3 w-1.5 rounded-sm opacity-0"
      :class="piece.colour"
    />
  </div>
</template>
