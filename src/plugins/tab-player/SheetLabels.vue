<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { SheetLabel } from './sheetLabels';

/**
 * Letters laid over the sheet at alphaTab's coordinates: line names left of each notation staff, note names small
 * and light beside the fret numbers. Only to look at – clicks go through to the sheet.
 */
const { labels } = defineProps<{ labels: readonly SheetLabel[] }>();
const { t } = useI18n();

/** Line names end just left of the staff, centred on their line and as tall as a line gap; note names sit top right of the fret number. */
const KINDS = {
  line: 'font-semibold text-black/70 -translate-x-full -translate-y-1/2 pr-1',
  note: 'text-[9px] text-black/40 -translate-y-1/3',
} as const;
const text = (label: SheetLabel) => t(`tab-player.letters.${label.letter}`) + (label.sharp ? '♯' : '');
</script>

<template>
  <div class="pointer-events-none absolute inset-0" aria-hidden="true" data-testid="sheet-labels">
    <span
      v-for="(label, i) in labels"
      :key="i"
      class="absolute leading-none"
      :class="KINDS[label.kind]"
      :style="{ left: `${label.x}px`, top: `${label.y}px`, fontSize: label.gap ? `${Math.min(10, label.gap)}px` : undefined }"
      :data-kind="label.kind"
      >{{ text(label) }}</span
    >
  </div>
</template>
