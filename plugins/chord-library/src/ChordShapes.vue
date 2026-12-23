<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type ServiceMap } from '@/plugin-api';
import ChordDiagram from './ChordDiagram.vue';
import { diagramOf } from './diagram';
import { stringsOf, type Instrument } from './library';

/** A chord's easiest shapes as diagrams, on the instrument chosen in the chord library – for other plugins (a sheet …). */
const { chord, limit, theory, instrument, leftHanded } = defineProps<{
  chord: string;
  limit: number;
  theory: ServiceMap['theory'];
  instrument: Instrument;
  leftHanded: boolean;
}>();
const { t } = useI18n();
const shapes = computed(() => theory.voicings(chord, stringsOf(instrument, theory), limit));
const name = (fret: number | null) => (fret === null ? 'x' : String(fret));
</script>

<template>
  <div class="flex flex-wrap justify-center gap-3">
    <ChordDiagram
      v-for="shape in shapes"
      :key="shape.frets.join()"
      :diagram="diagramOf(shape, leftHanded)"
      :label="t('chord-library.page.shape', { chord: showNote(chord), frets: shape.frets.map(name).join(' ') })"
    />
    <p v-if="!shapes.length" class="text-sm opacity-70">{{ t('chord-library.page.noShape') }}</p>
  </div>
</template>
