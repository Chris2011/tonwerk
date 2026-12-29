<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote } from '@/plugin-api';
import { TwButton } from '@/shared/ui';

/** A neck to tap: every place on it is a button. The highest string is on top, as on a tab. */
const { tuning, frets, notes, string, leftHanded } = defineProps<{
  /** Lowest string first, with the capo in it. */
  tuning: readonly number[];
  frets: number;
  /** What the beat has now. */
  notes: readonly { string: number; fret: number }[];
  /** The string the cursor is on. */
  string: number;
  leftHanded: boolean;
}>();
const emit = defineEmits<{ pick: [string: number, fret: number] }>();
const { t } = useI18n();

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DOTS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24];
const nameOf = (pitch: number) => showNote(NAMES[pitch % 12]!);
const strings = computed(() => tuning.map((pitch, i) => ({ i, pitch, name: nameOf(pitch) })).reverse());
const columns = computed(() => Array.from({ length: frets + 1 }, (_, fret) => fret));
const grid = computed(() => ({ gridTemplateColumns: `1.5rem repeat(${frets + 1}, minmax(2.75rem, 1fr))` }));
const isOn = (i: number, fret: number) => notes.some((n) => n.string === i && n.fret === fret);
</script>

<template>
  <!-- left-handed: mirrored, the nut on the right -->
  <div
    class="overflow-x-auto rounded-box border border-base-300 bg-base-200 p-2"
    role="group"
    :aria-label="t('notation-editor.neck')"
    :dir="leftHanded ? 'rtl' : 'ltr'"
    data-testid="tab-neck"
  >
    <div v-for="s in strings" :key="s.i" class="grid min-w-max items-center" :style="grid">
      <span class="text-center text-xs" :class="s.i === string ? 'font-bold text-primary' : 'opacity-70'">{{ s.name }}</span>
      <TwButton
        v-for="fret in columns"
        :key="fret"
        variant="bare"
        class="relative flex h-7 cursor-pointer items-center justify-center border-e hover:bg-base-300 pointer-coarse:h-11"
        :class="fret === 0 ? 'border-e-4 border-base-content/60' : 'border-base-content/30'"
        tabindex="-1"
        :aria-label="t('notation-editor.place', { string: s.name, fret, note: nameOf(s.pitch + fret) })"
        :aria-pressed="isOn(s.i, fret)"
        :data-testid="`tab-fret-${s.i}-${fret}`"
        @click="emit('pick', s.i, fret)"
      >
        <span class="absolute inset-x-0 top-1/2 h-px bg-base-content/50" aria-hidden="true"></span>
        <span
          v-if="isOn(s.i, fret)"
          class="relative flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-content"
          >{{ nameOf(s.pitch + fret) }}</span
        >
      </TwButton>
    </div>
    <div class="grid min-w-max text-center text-xs opacity-60" :style="grid" aria-hidden="true">
      <span></span>
      <span v-for="fret in columns" :key="fret">{{ fret === 0 || DOTS.includes(fret) ? fret : '·' }}</span>
    </div>
  </div>
</template>
