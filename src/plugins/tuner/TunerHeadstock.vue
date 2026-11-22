<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { headstockLayout, SHAPES, type Peg } from './headstockLayout';
import { stringLook } from './stringLook';

/**
 * The instrument's headstock with one peg per string. Tapping a peg plays its reference note; the peg of
 * the string being tuned glows and shows which way to go, tuned pegs turn green. The drawing is decorative,
 * the pegs are real buttons.
 */
const {
  instrument,
  notes,
  active,
  tuned,
  hint = '',
} = defineProps<{
  instrument: string;
  notes: string[];
  active: number | null;
  tuned: readonly number[];
  /** Arrow or check for the active peg: ↑, ↓ or ✓. */
  hint?: string;
}>();
const emit = defineEmits<{ play: [index: number] }>();
const { t } = useI18n();

const ROW = 56; // px per peg row, the same in the drawing and in the button columns (h-14)
const W = 200;
const layout = computed(() => headstockLayout(notes.length));
const plateHeight = computed(() => layout.value.rows * ROW + 16);
const nutY = computed(() => plateHeight.value + 6);
const H = computed(() => nutY.value + 40);
const shape = computed(() => SHAPES[instrument] ?? 'guitar');

const POST_X = { left: 48, right: W - 48 } as const;
/** Tuning keys stick out at the side, as on a real headstock. */
const KEY_X = { left: 10, right: W - 10 } as const;
const postX = (side: Peg['side']) => POST_X[side];
const rowY = (row: number) => 28 + row * ROW;
/** Where each string crosses the nut, spread evenly from left to right. */
const nutX = (index: number) => {
  const n = notes.length;
  return n === 1 ? W / 2 : 74 + (index * (W - 148)) / (n - 1);
};

const PLATES = {
  // Flat headstock, a little wider at the top.
  guitar: (h: number) => `M 62 ${h} L 32 14 Q 32 0 48 0 L ${W - 48} 0 Q ${W - 32} 0 ${W - 32} 14 L ${W - 62} ${h} Z`,
  // Narrow peg box; the scroll is drawn on top.
  scroll: (h: number) => `M 66 ${h} L 58 24 Q 58 14 68 14 L ${W - 68} 14 Q ${W - 58} 14 ${W - 58} 24 L ${W - 66} ${h} Z`,
  // Rounded banjo peghead.
  banjo: (h: number) => `M 62 ${h} L 36 34 Q ${W / 2} -18 ${W - 36} 34 L ${W - 62} ${h} Z`,
} as const;

const strings = computed(() =>
  layout.value.pegs.map((peg) => ({
    ...peg,
    x1: nutX(peg.string),
    y1: nutY.value,
    x2: postX(peg.side),
    keyX: KEY_X[peg.side],
    y2: rowY(peg.row),
    look: stringLook(peg.string, active, tuned),
  })),
);
/** Left pegs right-aligned before the drawing, right pegs left-aligned after it. */
const SIDES = { left: 'order-1 items-end', right: 'order-3 items-start' } as const;
/** Button slots per side, top to bottom; empty where a side has fewer pegs. */
const columns = computed(() =>
  (['left', 'right'] as const).map((side) => ({
    side,
    slots: Array.from({ length: layout.value.rows }, (_, row) => layout.value.pegs.find((p) => p.side === side && p.row === row) ?? null),
  })),
);
</script>

<template>
  <div class="flex items-start justify-center gap-1" role="group" :aria-label="t('tuner.strings')" data-testid="tuner-headstock">
    <template v-for="column in columns" :key="column.side">
      <div :class="SIDES[column.side]" class="flex flex-col">
        <div v-for="(peg, row) in column.slots" :key="row" class="flex h-14 items-center">
          <TwButton
            v-if="peg"
            size="sm"
            :variant="stringLook(peg.string, active, tuned).variant"
            class="min-w-14 rounded-full"
            :class="{ 'animate-pulse': peg.string === active && hint !== '✓' }"
            :aria-pressed="peg.string === active"
            :aria-label="t(stringLook(peg.string, active, tuned).label, { note: notes[peg.string] })"
            :data-tuned="tuned.includes(peg.string)"
            @click="emit('play', peg.string)"
          >
            {{ notes[peg.string] }}
            <span v-if="peg.string === active && hint" aria-hidden="true">{{ hint }}</span>
            <span v-else-if="tuned.includes(peg.string)" aria-hidden="true">✓</span>
          </TwButton>
        </div>
      </div>
    </template>
    <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" class="order-2 shrink-0" aria-hidden="true">
      <path :d="PLATES[shape](plateHeight)" class="fill-neutral stroke-base-content/30" stroke-width="1.5" />
      <g v-if="shape === 'scroll'" class="fill-neutral stroke-base-content/30" stroke-width="1.5">
        <circle :cx="W / 2" cy="14" r="14" />
        <circle :cx="W / 2" cy="14" r="6" class="fill-none stroke-neutral-content/40" />
      </g>
      <!-- Tuning keys: a shaft through the plate to the post, a wing outside; coloured like the string. -->
      <g v-for="s in strings" :key="`k${s.string}`">
        <line :x1="s.keyX" :y1="s.y2" :x2="s.x2" :y2="s.y2" class="stroke-base-content/40" stroke-width="4" stroke-linecap="round" />
        <ellipse :cx="s.keyX" :cy="s.y2" rx="8" ry="12" :class="s.look.key" class="transition-colors" />
      </g>
      <rect x="62" :y="plateHeight" :width="W - 124" :height="H - plateHeight" class="fill-base-200" />
      <rect x="60" :y="nutY - 3" :width="W - 120" height="6" rx="2" class="fill-base-content/70" />
      <line
        v-for="s in strings"
        :key="s.string"
        :x1="s.x1"
        :y1="s.y1"
        :x2="s.x2"
        :y2="s.y2"
        :class="s.look.stroke"
        :stroke-width="s.look.width"
        class="transition-colors"
      />
      <line
        v-for="s in strings"
        :key="`n${s.string}`"
        :x1="s.x1"
        :y1="nutY"
        :x2="s.x1"
        :y2="H"
        class="stroke-base-content/40"
        stroke-width="1.2"
      />
      <circle
        v-for="s in strings"
        :key="`p${s.string}`"
        :cx="s.x2"
        :cy="s.y2"
        r="6"
        class="fill-neutral-content/80 stroke-neutral"
        stroke-width="2"
      />
    </svg>
  </div>
</template>
