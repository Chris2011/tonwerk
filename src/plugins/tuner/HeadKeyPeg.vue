<script setup lang="ts">
/** Violin peg: a rosewood shaft through the peg box, a shaped head outside with a pearl dot. `dir` points inward. */
const { x, y, postX, dir, rx, ry } = defineProps<{
  x: number;
  y: number;
  postX: number;
  dir: number;
  rx: number;
  ry: number;
  metal: string;
}>();
</script>

<template>
  <g>
    <line :x1="x" :y1="y" :x2="postX + dir * 34" :y2="y" class="stroke-wood-dark" stroke-width="5" stroke-linecap="round" />
    <circle :cx="x + dir * (rx + 3)" :cy="y" r="5" class="fill-wood-dark stroke-wood-light" stroke-width="0.8" />
    <path
      :d="`M ${x + dir * rx} ${y - 4} Q ${x} ${y - ry * 1.3} ${x - dir * rx} ${y - ry * 0.4} Q ${x - dir * rx * 1.15} ${y} ${x - dir * rx} ${y + ry * 0.4} Q ${x} ${y + ry * 1.3} ${x + dir * rx} ${y + 4} Z`"
      class="fill-wood-dark stroke-wood-light"
      stroke-width="0.8"
    />
    <circle :cx="x - dir * rx * 0.5" :cy="y" r="2.4" class="fill-pearl" />
  </g>
</template>
