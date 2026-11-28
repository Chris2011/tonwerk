<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { fretboardLayout } from './fretboardLayout';

/** What the tab player hands its panels (`NowPlaying` there): tuning top line first, fret range, notes now. */
interface NowPlaying {
  tuning: readonly number[];
  frets: number;
  notes: readonly { string: number; fret: number }[];
}

/** The neck with the notes sounding now as dots, named; open strings left of the nut (right when left-handed). */
const { now, leftHanded } = defineProps<{ now: NowPlaying; leftHanded: () => boolean }>();
const { t } = useI18n();

const layout = computed(() => fretboardLayout(now.tuning.length, now.frets, leftHanded()));
const strings = computed(() => now.tuning.map((_, i) => ({ y: layout.value.stringY(i), width: 1 + (i * 1.5) / now.tuning.length })));
const PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = (midi: number) => {
  const pitch = PITCHES[midi % 12]!;
  return t(`tab-player.letters.${pitch[0]}`) + (pitch.length > 1 ? '♯' : '');
};
const notes = computed(() =>
  now.notes.map((note) => ({
    ...note,
    x: layout.value.noteX(note.fret),
    y: layout.value.stringY(note.string),
    name: nameOf(now.tuning[note.string]! + note.fret),
  })),
);
const label = computed(() =>
  notes.value.length
    ? `${t('fretboard.label')}: ${notes.value.map((n) => t('fretboard.note', { note: n.name, string: n.string + 1, fret: n.fret })).join(', ')}`
    : t('fretboard.silent'),
);
</script>

<template>
  <div class="overflow-x-auto" data-testid="fretboard">
    <svg
      :viewBox="`0 0 ${layout.width} ${layout.height}`"
      class="mx-auto block w-full max-w-2xl min-w-[32rem]"
      role="img"
      :aria-label="label"
    >
      <rect
        :x="Math.min(layout.nut, layout.fretX(now.frets))"
        y="0"
        :width="Math.abs(layout.fretX(now.frets) - layout.nut)"
        :height="layout.neck"
        class="fill-base-200"
      />
      <circle v-for="dot in layout.dots" :key="dot.x" :cx="dot.x" :cy="dot.y[0]" r="3" class="fill-base-content/15" />
      <template v-for="dot in layout.doubleDots" :key="dot.x">
        <circle v-for="y in dot.y" :key="y" :cx="dot.x" :cy="y" r="3" class="fill-base-content/15" />
      </template>
      <line :x1="layout.nut" :x2="layout.nut" y1="0" :y2="layout.neck" class="stroke-base-content/70" stroke-width="4" />
      <line
        v-for="fret in now.frets"
        :key="fret"
        :x1="layout.fretX(fret)"
        :x2="layout.fretX(fret)"
        y1="0"
        :y2="layout.neck"
        class="stroke-base-content/30"
        stroke-width="1.5"
      />
      <line
        v-for="(string, i) in strings"
        :key="i"
        x1="0"
        :x2="layout.width"
        :y1="string.y"
        :y2="string.y"
        class="stroke-base-content/60"
        :stroke-width="string.width"
      />
      <text v-for="n in layout.numbers" :key="n.fret" :x="n.x" :y="n.y" text-anchor="middle" class="fill-base-content/50 text-[10px]">
        {{ n.fret }}
      </text>
      <g v-for="note in notes" :key="`${note.string}-${note.fret}`" data-testid="fretboard-note">
        <circle :cx="note.x" :cy="note.y" r="7" class="fill-primary" />
        <text
          :x="note.x"
          :y="note.y"
          text-anchor="middle"
          dominant-baseline="central"
          class="fill-primary-content text-[9px] font-semibold"
        >
          {{ note.name }}
        </text>
      </g>
    </svg>
  </div>
</template>
