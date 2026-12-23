<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { noteAt, strokeOf, type DrumNote, type Row } from './steps';

/** The grid: a row a drum, a cell a step. A tap sets or clears it; arrow keys go from cell to cell. */
const { rows, notes, from, count, playing } = defineProps<{
  rows: readonly Row[];
  notes: readonly DrumNote[];
  /** The first step shown, and how many. */
  from: number;
  count: number;
  /** The step that sounds now. */
  playing?: number;
}>();
const emit = defineEmits<{ tap: [row: Row, step: number]; hear: [row: Row] }>();
const { t } = useI18n();

const grid = useTemplateRef<HTMLElement>('grid');
/** The one cell in the tab order. */
const focus = shallowRef({ row: 0, col: 0 });
const STEPS: Record<string, readonly [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };

function move(event: KeyboardEvent, row: number, col: number): void {
  const by = STEPS[event.key];
  if (!by) {
    return;
  }
  event.preventDefault();
  focus.value = { row: Math.max(0, Math.min(rows.length - 1, row + by[0])), col: Math.max(0, Math.min(count - 1, col + by[1])) };
  void nextTick(() => grid.value?.querySelector<HTMLElement>('[data-step][tabindex="0"]')?.focus());
}

// full class names: Tailwind needs them
const LOOK = {
  soft: 'bg-primary/40 border-primary',
  normal: 'bg-primary border-primary',
  accent: 'bg-primary border-base-content ring-2 ring-base-content',
} as const;
function look(row: Row, step: number): string {
  const note = noteAt(notes, row, step);
  // four steps are a beat: every second beat a little darker
  return note ? LOOK[strokeOf(note.velocity)] : Math.floor(step / 4) % 2 ? 'bg-base-300 border-base-300' : 'bg-base-200 border-base-300';
}
function label(row: Row, step: number): string {
  const note = noteAt(notes, row, step);
  return t('beat-maker.step', {
    drum: t(`beat-maker.drums.${row.id}`),
    step: step + 1,
    state: t(note ? `beat-maker.strokes.${strokeOf(note.velocity)}` : 'beat-maker.off'),
  });
}
</script>

<template>
  <div ref="grid" class="overflow-x-auto pb-2" role="group" :aria-label="t('beat-maker.grid')" data-testid="beat-grid">
    <div v-for="(row, r) in rows" :key="row.id" class="flex w-max items-center gap-1 py-0.5" data-testid="beat-row">
      <TwButton
        size="sm"
        variant="ghost"
        class="sticky left-0 z-10 w-24 shrink-0 justify-start bg-base-100 px-2"
        @click="emit('hear', row)"
      >
        {{ t(`beat-maker.drums.${row.id}`) }}
      </TwButton>
      <TwButton
        v-for="(_, c) in count"
        :key="c"
        variant="bare"
        class="h-10 w-8 shrink-0 pointer-coarse:h-11 pointer-coarse:w-11 rounded-md border"
        :class="[look(row, from + c), { 'ms-1': c && c % 4 === 0, 'outline-2 outline-info': playing === from + c }]"
        :aria-label="label(row, from + c)"
        :aria-pressed="!!noteAt(notes, row, from + c)"
        :tabindex="focus.row === r && focus.col === c ? 0 : -1"
        :data-step="from + c"
        :data-testid="`beat-${row.id}-${from + c}`"
        @focus="focus = { row: r, col: c }"
        @keydown="move($event, r, c)"
        @click="emit('tap', row, from + c)"
      />
    </div>
  </div>
</template>
