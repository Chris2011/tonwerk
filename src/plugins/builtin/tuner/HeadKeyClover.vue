<script setup lang="ts">
/** Bass tuner: an open worm gear beside the post, a long shaft and a big clover-leaf key. `dir` points inward. */
const { x, y, postX, dir, rx, metal } = defineProps<{
  x: number;
  y: number;
  postX: number;
  dir: number;
  rx: number;
  ry: number;
  metal: string;
}>();
const LEAVES = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;
</script>

<template>
  <g>
    <line :x1="x" :y1="y" :x2="postX - dir * 6" :y2="y" class="stroke-metal-dark" stroke-width="4" stroke-linecap="round" />
    <circle :cx="postX - dir * 15" :cy="y + 6" r="8" :fill="metal" class="stroke-metal-dark" stroke-width="2" stroke-dasharray="2 1.6" />
    <rect :x="x + dir * 12 - 5" :y="y - 6" width="10" height="12" rx="2" :fill="metal" class="stroke-metal-dark" stroke-width="0.8" />
    <circle
      v-for="([dx, dy], i) in LEAVES"
      :key="i"
      :cx="x + (dx * rx) / 2.4"
      :cy="y + (dy * rx) / 2.4"
      :r="rx / 2"
      :fill="metal"
      class="stroke-metal-dark"
      stroke-width="0.8"
    />
    <circle :cx="x" :cy="y" :r="rx / 3" :fill="metal" />
    <circle :cx="x - rx / 3" :cy="y - rx / 3" :r="rx / 6" class="fill-metal-light" opacity="0.8" />
  </g>
</template>
