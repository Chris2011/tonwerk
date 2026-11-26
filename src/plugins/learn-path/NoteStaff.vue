<script setup lang="ts">
import { computed } from 'vue';
import { staffNote, type Clef } from './staff';

/** One note on a five-line staff with its clef – the picture for "recognise" and "play" exercises. */
const {
  midi,
  clef = 'treble',
  label,
  compact = false,
} = defineProps<{ midi: number; clef?: Clef; label: string; /** Lower, where space is short (a song). */ compact?: boolean }>();
const HEIGHTS = { true: 'h-24', false: 'h-36' } as const;

/** Half the line distance: one staff position. */
const STEP = 6;
const BOTTOM = 92;
const y = (position: number) => BOTTOM - position * STEP;
const note = computed(() => staffNote(midi, clef));
/** Clefs as music symbols; the bass clef sits a little higher on its line. */
const CLEFS = {
  treble: { glyph: '𝄞', y: 100, size: 62, octave: false },
  bass: { glyph: '𝄢', y: 78, size: 46, octave: false },
  guitar: { glyph: '𝄞', y: 100, size: 62, octave: true },
} as const;
const NOTE_X = 120;
</script>

<template>
  <svg viewBox="0 0 200 140" class="mx-auto w-auto" :class="HEIGHTS[`${compact}`]" role="img" :aria-label="label" data-testid="note-staff">
    <line
      v-for="line in 5"
      :key="line"
      x1="8"
      x2="192"
      :y1="y((line - 1) * 2)"
      :y2="y((line - 1) * 2)"
      class="stroke-base-content"
      stroke-width="1.5"
    />
    <text x="12" :y="CLEFS[clef].y" :font-size="CLEFS[clef].size" class="fill-base-content">{{ CLEFS[clef].glyph }}</text>
    <!-- Guitar: the small 8 below the clef says "sounds an octave lower". -->
    <text v-if="CLEFS[clef].octave" x="22" y="122" font-size="12" class="fill-base-content">8</text>
    <line
      v-for="ledger in note.ledgers"
      :key="ledger"
      :x1="NOTE_X - 14"
      :x2="NOTE_X + 14"
      :y1="y(ledger)"
      :y2="y(ledger)"
      class="stroke-base-content"
      stroke-width="1.5"
    />
    <text v-if="note.sharp" :x="NOTE_X - 26" :y="y(note.position) + 6" font-size="20" class="fill-base-content">♯</text>
    <ellipse
      :cx="NOTE_X"
      :cy="y(note.position)"
      rx="8"
      ry="6"
      class="fill-base-content"
      :transform="`rotate(-20 ${NOTE_X} ${y(note.position)})`"
      data-testid="staff-note"
      :data-position="note.position"
    />
  </svg>
</template>
