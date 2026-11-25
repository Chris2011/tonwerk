<script setup lang="ts">
import { computed } from 'vue';

/**
 * A chord box as in songbooks: strings standing, the nut on top, a dot where a finger presses, "o" above an
 * open string. `frets` per string from the lowest to the highest, 0 = open.
 */
const { frets, strings, label } = defineProps<{ frets: readonly number[]; strings: readonly string[]; label: string }>();

const FRETS_SHOWN = 4;
const GAP = 28;
const LEFT = 24;
const TOP = 34;
const width = computed(() => LEFT * 2 + GAP * (frets.length - 1));
const height = TOP + GAP * FRETS_SHOWN + 30;
const x = (string: number) => LEFT + string * GAP;
</script>

<template>
  <svg :viewBox="`0 0 ${width} ${height}`" class="h-56 w-auto" role="img" :aria-label="label" data-testid="chord-diagram">
    <!-- Nut and frets. -->
    <rect :x="LEFT - 2" :y="TOP - 5" :width="GAP * (frets.length - 1) + 4" height="5" class="fill-base-content" />
    <line
      v-for="f in FRETS_SHOWN"
      :key="`fret-${f}`"
      :x1="LEFT"
      :x2="x(frets.length - 1)"
      :y1="TOP + f * GAP"
      :y2="TOP + f * GAP"
      class="stroke-base-content/40"
      stroke-width="2"
    />
    <template v-for="(fret, string) in frets" :key="string">
      <line :x1="x(string)" :x2="x(string)" :y1="TOP" :y2="TOP + FRETS_SHOWN * GAP" class="stroke-base-content" stroke-width="2" />
      <circle v-if="fret === 0" :cx="x(string)" :cy="TOP - 16" r="6" class="fill-none stroke-base-content" stroke-width="2" />
      <circle v-else :cx="x(string)" :cy="TOP + (fret - 0.5) * GAP" r="9" class="fill-primary" />
      <text :x="x(string)" :y="height - 8" text-anchor="middle" class="fill-base-content text-xs opacity-70">{{ strings[string] }}</text>
    </template>
  </svg>
</template>
