<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { staffNote, type Clef } from './staff';

/**
 * One note on a five-line staff with its clef – the picture for "recognise" and "play" exercises. A tap on the note
 * head plays it (`play`); a line under the staff says so. The head has a larger, invisible hit area around it, so a
 * finger finds it; it is a keyboard-reachable button for screen readers too.
 */
const {
  midi,
  clef = 'treble',
  label,
  compact = false,
} = defineProps<{ midi: number; clef?: Clef; label: string; /** Lower, where space is short (a song). */ compact?: boolean }>();
const emit = defineEmits<{ play: [] }>();
const { t } = useI18n();
const HEIGHTS = { true: 'h-28', false: 'h-44' } as const;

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
/** The invisible hit area around the note head (SVG units). */
const HIT_RADIUS = 18;

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    emit('play');
  }
}
</script>

<template>
  <div class="flex flex-col items-center gap-1">
    <svg
      viewBox="0 0 200 140"
      class="mx-auto w-auto"
      :class="HEIGHTS[`${compact}`]"
      role="img"
      :aria-label="label"
      data-testid="note-staff"
    >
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
      <!-- The note head: tap (or Enter/Space) to hear it. -->
      <g
        role="button"
        tabindex="0"
        class="group cursor-pointer outline-none"
        :aria-label="`${label} – ${t('learn-path.staff.tapToHear')}`"
        data-testid="note-staff-play"
        @click="emit('play')"
        @keydown="onKey"
      >
        <circle
          :cx="NOTE_X"
          :cy="y(note.position)"
          :r="HIT_RADIUS"
          class="fill-transparent group-hover:fill-base-content/10 group-focus-visible:stroke-primary"
          stroke-width="2"
        />
        <ellipse
          :cx="NOTE_X"
          :cy="y(note.position)"
          rx="8"
          ry="6"
          class="fill-base-content group-hover:fill-primary"
          :transform="`rotate(-20 ${NOTE_X} ${y(note.position)})`"
          data-testid="staff-note"
          :data-position="note.position"
        />
      </g>
    </svg>
    <p class="grow-0 text-center text-sm opacity-70" data-testid="note-staff-hint">🔊 {{ t('learn-path.staff.tapToHear') }}</p>
  </div>
</template>
