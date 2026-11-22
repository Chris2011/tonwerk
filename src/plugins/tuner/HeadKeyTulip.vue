<script setup lang="ts">
/** Enclosed guitar machine head: housing at the plate's edge, shaft, tulip-shaped key. `dir` points inward. */
const { x, y, postX, dir, rx, ry, metal } = defineProps<{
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
    <line :x1="x" :y1="y" :x2="postX" :y2="y" class="stroke-metal-dark" stroke-width="3.5" stroke-linecap="round" />
    <rect :x="x + dir * 15 - 8" :y="y - 9" width="16" height="18" rx="3" :fill="metal" class="stroke-metal-dark" stroke-width="0.8" />
    <circle :cx="x + dir * 15" :cy="y - 5" r="1.2" class="fill-metal-dark" />
    <path
      :d="`M ${x + dir * 6} ${y - 3} Q ${x - dir * rx} ${y - ry} ${x - dir * rx * 1.1} ${y} Q ${x - dir * rx} ${y + ry} ${x + dir * 6} ${y + 3} Z`"
      :fill="metal"
      class="stroke-metal-dark"
      stroke-width="0.8"
    />
    <ellipse :cx="x - dir * rx * 0.45" :cy="y - ry * 0.35" :rx="rx * 0.25" :ry="ry * 0.2" class="fill-metal-light" opacity="0.8" />
  </g>
</template>
