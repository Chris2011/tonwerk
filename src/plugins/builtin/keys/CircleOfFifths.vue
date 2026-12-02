<script setup lang="ts">
import { CENTER, labelAt, RINGS, romanAt, segmentPath, type Ring } from './circle';

/**
 * The circle of fifths: majors outside, their relative minors inside, the key signature round the edge. Each key is
 * a button; the chosen one is filled, the chords of its key (the five next to it) are tinted and show their degree.
 */
const { majors, minors, signatures, majorIndex, mode, label } = defineProps<{
  /** Labels round the circle, from the top clockwise. */
  majors: readonly string[];
  minors: readonly string[];
  signatures: readonly string[];
  /** Where the chosen key's major sits, and whether the major or the minor is chosen. */
  majorIndex: number;
  mode: 'major' | 'minor';
  label: string;
}>();
const emit = defineEmits<{ choose: [index: number, ring: Ring] }>();

const SEGMENTS = Array.from({ length: 12 }, (_, index) => index).flatMap((index) =>
  (['outer', 'inner'] as const).map((ring) => ({ index, ring, path: segmentPath(index, ring) })),
);
const MODE_OF_RING = { outer: 'major', inner: 'minor' } as const;
const stateOf = (index: number, ring: Ring) =>
  index === majorIndex && MODE_OF_RING[ring] === mode ? 'chosen' : romanAt(index, ring, majorIndex, mode) ? 'inKey' : 'other';
/** Look per state, full class names. */
const FILLS = { chosen: 'fill-primary', inKey: 'fill-primary/25', other: 'fill-base-200' } as const;
const TEXTS = { chosen: 'fill-primary-content', inKey: 'fill-base-content', other: 'fill-base-content' } as const;
const SIZES = { outer: 22, inner: 17 } as const;
/** A label's place, moved down by `dy` – the name above its degree. */
const at = (index: number, ring: Ring, dy: number) => {
  const { x, y } = labelAt(index, ring);
  return { x, y: y + dy };
};
const nameOf = (index: number, ring: Ring) => (ring === 'outer' ? majors : minors)[index]!;
</script>

<template>
  <svg viewBox="-24 -24 448 448" class="w-full max-w-md" role="group" :aria-label="label" data-testid="circle">
    <circle :cx="CENTER" :cy="CENTER" :r="RINGS.inner[0]" class="fill-base-100" />
    <g
      v-for="s in SEGMENTS"
      :key="`${s.ring}${s.index}`"
      role="button"
      tabindex="0"
      class="cursor-pointer outline-none [&:focus-visible>path]:stroke-[4] [&:focus-visible>path]:stroke-[var(--color-base-content)]"
      :aria-label="nameOf(s.index, s.ring)"
      :aria-pressed="stateOf(s.index, s.ring) === 'chosen'"
      :data-state="stateOf(s.index, s.ring)"
      :data-testid="`circle-${s.ring}-${s.index}`"
      @click="emit('choose', s.index, s.ring)"
      @keydown.enter.prevent="emit('choose', s.index, s.ring)"
      @keydown.space.prevent="emit('choose', s.index, s.ring)"
    >
      <path :d="s.path" class="stroke-base-100 stroke-2 transition-colors" :class="FILLS[stateOf(s.index, s.ring)]" />
      <text
        v-bind="at(s.index, s.ring, romanAt(s.index, s.ring, majorIndex, mode) ? -7 : 0)"
        text-anchor="middle"
        dominant-baseline="central"
        class="font-semibold"
        :class="TEXTS[stateOf(s.index, s.ring)]"
        :font-size="SIZES[s.ring]"
      >
        {{ nameOf(s.index, s.ring) }}
      </text>
      <text
        v-if="romanAt(s.index, s.ring, majorIndex, mode)"
        v-bind="at(s.index, s.ring, 13)"
        text-anchor="middle"
        dominant-baseline="central"
        font-size="12"
        :class="TEXTS[stateOf(s.index, s.ring)]"
      >
        {{ romanAt(s.index, s.ring, majorIndex, mode) }}
      </text>
    </g>
    <text
      v-for="(signature, index) in signatures"
      :key="`sig${index}`"
      v-bind="labelAt(index, 'outer', 48)"
      text-anchor="middle"
      dominant-baseline="central"
      font-size="13"
      class="fill-base-content opacity-70"
      aria-hidden="true"
    >
      {{ signature }}
    </text>
  </svg>
</template>
