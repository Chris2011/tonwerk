<script setup lang="ts">
import { computed } from 'vue';
import { DIAGRAM_FRETS, type Diagram } from './diagram';

/** A chord diagram in SVG: strings upright, frets across, the nut (or the start fret), dots, a barre, x and o above. */
const { diagram, label } = defineProps<{ diagram: Diagram; label: string }>();

const GAP = 16;
const ROW = 20;
const TOP = 24;
const LEFT = 18;
const width = computed(() => LEFT * 2 + GAP * (diagram.strings.length - 1));
const height = TOP + ROW * DIAGRAM_FRETS + 8;
const x = (string: number) => LEFT + string * GAP;
const y = (row: number) => TOP + ROW * (row - 0.5);
</script>

<template>
  <svg :viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="label" class="h-auto w-full max-w-40 text-base-content">
    <!-- frets, the nut thick -->
    <line
      v-for="row in DIAGRAM_FRETS + 1"
      :key="`f${row}`"
      :x1="x(0)"
      :x2="x(diagram.strings.length - 1)"
      :y1="TOP + ROW * (row - 1)"
      :y2="TOP + ROW * (row - 1)"
      stroke="currentColor"
      :stroke-width="row === 1 && diagram.baseFret === 1 ? 4 : 1"
      opacity="0.6"
    />
    <line
      v-for="(_, string) in diagram.strings"
      :key="`s${string}`"
      :x1="x(string)"
      :x2="x(string)"
      :y1="TOP"
      :y2="TOP + ROW * DIAGRAM_FRETS"
      stroke="currentColor"
      opacity="0.6"
    />
    <text v-if="diagram.baseFret > 1" :x="2" :y="y(1) + 4" font-size="10" fill="currentColor">{{ diagram.baseFret }}</text>
    <rect
      v-if="diagram.barre"
      :x="x(diagram.barre.from) - 6"
      :y="y(diagram.barre.row) - 6"
      :width="x(diagram.barre.to) - x(diagram.barre.from) + 12"
      height="12"
      rx="6"
      class="fill-primary"
    />
    <template v-for="(mark, string) in diagram.strings" :key="`m${string}`">
      <text v-if="typeof mark === 'string'" :x="x(string)" :y="TOP - 7" font-size="11" text-anchor="middle" fill="currentColor">
        {{ mark === 'x' ? '×' : '○' }}
      </text>
      <circle v-else :cx="x(string)" :cy="y(mark)" r="6" class="fill-primary" />
    </template>
  </svg>
</template>
