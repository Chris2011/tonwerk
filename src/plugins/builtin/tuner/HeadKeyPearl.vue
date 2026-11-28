<script setup lang="ts">
/** Friction or planetary tuner: a metal collar on the plate and a round pearl button. `dir` points inward. */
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
    <line :x1="x" :y1="y" :x2="postX" :y2="y" class="stroke-metal-dark" stroke-width="3" stroke-linecap="round" />
    <rect :x="x + dir * (rx + 4) - 4" :y="y - 6" width="8" height="12" rx="2" :fill="metal" class="stroke-metal-dark" stroke-width="0.8" />
    <ellipse :cx="x" :cy="y" :rx="rx" :ry="ry" class="fill-pearl stroke-pearl-shade" stroke-width="1.5" />
    <ellipse :cx="x - rx * 0.3" :cy="y - ry * 0.3" :rx="rx * 0.35" :ry="ry * 0.25" class="fill-white" opacity="0.7" />
  </g>
</template>
