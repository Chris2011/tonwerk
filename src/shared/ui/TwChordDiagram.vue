<script setup lang="ts">
import { computed } from 'vue';

/**
 * A chord box as in songbooks: strings standing, the nut on top, a dot with the finger's number where a finger
 * presses, "o" above a string played open, "×" above one not played. Per string from the lowest to the highest:
 * `frets` (0 = open, null = not played) and `fingers` (1 = index … 4 = little finger, null for none). `animated`: the
 * fingers come down one after the other, the index finger first (not for who prefers reduced motion).
 */
const {
  frets,
  fingers,
  strings,
  label,
  animated = false,
} = defineProps<{
  frets: readonly (number | null)[];
  fingers: readonly (number | null)[];
  strings: readonly string[];
  label: string;
  animated?: boolean;
}>();

const FRETS_SHOWN = 4;
const GAP = 30;
const LEFT = 24;
const TOP = 36;
const width = computed(() => LEFT * 2 + GAP * (frets.length - 1));
const height = TOP + GAP * FRETS_SHOWN + 30;
const x = (string: number) => LEFT + string * GAP;
/** What sits above or on a string: played open, not played, or a finger on a fret. */
const kindOf = (fret: number | null) => {
  if (fret === null) {
    return 'muted';
  }
  return fret === 0 ? 'open' : 'pressed';
};
</script>

<template>
  <svg :viewBox="`0 0 ${width} ${height}`" class="h-48 w-auto" role="img" :aria-label="label" data-testid="chord-diagram">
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
      <circle v-if="kindOf(fret) === 'open'" :cx="x(string)" :cy="TOP - 17" r="6" class="fill-none stroke-base-content" stroke-width="2" />
      <text v-else-if="kindOf(fret) === 'muted'" :x="x(string)" :y="TOP - 11" text-anchor="middle" font-size="16" class="fill-base-content">
        ×
      </text>
      <g v-else :data-finger="fingers[string]" :class="{ press: animated }" :style="{ '--finger': fingers[string] ?? 0 }">
        <circle :cx="x(string)" :cy="TOP + (fret! - 0.5) * GAP" r="11" class="fill-primary" />
        <text
          :x="x(string)"
          :y="TOP + (fret! - 0.5) * GAP + 5"
          text-anchor="middle"
          font-size="14"
          font-weight="700"
          class="fill-primary-content"
        >
          {{ fingers[string] ?? '' }}
        </text>
      </g>
      <text :x="x(string)" :y="height - 8" text-anchor="middle" class="fill-base-content text-xs opacity-70">{{ strings[string] }}</text>
    </template>
  </svg>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .press {
    animation: press 0.4s ease-out both;
    animation-delay: calc(var(--finger) * 0.5s);
  }
}
@keyframes press {
  from {
    opacity: 0;
    transform: translateY(-1rem);
  }
}
</style>
