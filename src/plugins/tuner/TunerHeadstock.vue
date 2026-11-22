<script setup lang="ts">
import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import { headstockLayout } from './headstockLayout';
import { shapeOf, W } from './headstockShapes';
import { stringLook, stringState } from './stringLook';
import { tuneZone, ZONE_FILLS, ZONE_STROKES } from './zones';

/**
 * The tuner shown as the instrument's headstock – the whole display, not just the string choice. On top a
 * bar shows too low ◀ ● ▶ too high with the green middle; the string being tuned lights up in the colour of
 * how close it is, its key gets a ring. Tapping a peg plays its string. The drawing is decorative (the text
 * below says the same in words); the pegs are real buttons.
 */
const {
  instrument,
  notes,
  active,
  tuned,
  cents = null,
  inTune = false,
  labels = true,
  target = null,
  hint = '',
} = defineProps<{
  instrument: string;
  notes: string[];
  active: number | null;
  tuned: readonly number[];
  cents?: number | null;
  inTune?: boolean;
  /** "too low / too high" and the target note on the bar. */
  labels?: boolean;
  target?: string | null;
  /** Arrow or check for the active peg: ↑, ↓ or ✓. */
  hint?: string;
}>();
const emit = defineEmits<{ play: [index: number] }>();
const { t } = useI18n();
const id = useId();

const C = W / 2;
const BAR = { y: 24, h: 12, half: 88 }; // the meter on top
const ROW = 56; // px per peg row, the same in the drawing and in the button columns (h-14)
const PLATE_TOP = 70;
/** Shaft width and key material per key style. */
const KEYS = {
  machine: { shaft: 4, fill: 'metal', housing: true },
  button: { shaft: 4, fill: 'metal', housing: false },
  peg: { shaft: 5, fill: 'wood', housing: false },
} as const;
const WIDTHS = { active: 2.5, tuned: 1.6, open: 1.4 } as const;

const shape = computed(() => shapeOf(instrument));
const key = computed(() => KEYS[shape.value.key]);
const layout = computed(() => headstockLayout(notes.length));
const rowY = (row: number) => PLATE_TOP + 34 + row * ROW;
const plateBottom = computed(() => rowY(layout.value.rows - 1) + 36);
const nutY = computed(() => plateBottom.value + 4);
const H = computed(() => nutY.value + 40);

const zone = computed(() => tuneZone(cents, inTune));
const dotX = computed(() => C + (Math.max(-50, Math.min(50, cents ?? 0)) / 50) * BAR.half);
/** Strings: the active one in the colour of its zone, tuned ones green, the others metal. */
const strokes = computed(() => ({ active: ZONE_STROKES[zone.value], tuned: 'stroke-success', open: 'stroke-metal' }));
const rings = computed(() => ({ active: ZONE_STROKES[zone.value], tuned: 'stroke-success', open: 'stroke-transparent' }));
const fills = computed(() => ({ metal: `url(#${id}-metal)`, wood: 'var(--color-wood-dark)' }));

const nutX = (index: number) => {
  const { left, right } = shape.value.nut;
  const n = notes.length;
  return n === 1 ? C : left + 6 + (index * (right - left - 12)) / (n - 1);
};
const strings = computed(() =>
  layout.value.pegs.map((peg) => {
    const x2 = shape.value.postX[peg.side];
    const keyX = shape.value.keyX[peg.side];
    return {
      ...peg,
      x1: nutX(peg.string),
      x2,
      keyX,
      housingX: (x2 + keyX) / 2,
      y: rowY(peg.row),
      state: stringState(peg.string, active, tuned),
    };
  }),
);

/** Left pegs right-aligned before the drawing, right pegs left-aligned after it. */
const SIDES = { left: 'order-1 items-end', right: 'order-3 items-start' } as const;
const columns = computed(() =>
  (['left', 'right'] as const).map((side) => ({
    side,
    slots: Array.from({ length: layout.value.rows }, (_, row) => layout.value.pegs.find((p) => p.side === side && p.row === row) ?? null),
  })),
);
const spacer = computed(() => rowY(0) - ROW / 2);
</script>

<template>
  <div class="flex items-start justify-center gap-1" role="group" :aria-label="t('tuner.strings')" data-testid="tuner-headstock">
    <template v-for="column in columns" :key="column.side">
      <div :class="SIDES[column.side]" class="flex flex-col">
        <div :style="{ height: `${spacer}px` }" />
        <div v-for="(peg, row) in column.slots" :key="row" class="flex h-14 items-center">
          <TwButton
            v-if="peg"
            size="sm"
            :variant="stringLook(peg.string, active, tuned).variant"
            class="min-w-14 rounded-full"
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
      <defs>
        <linearGradient :id="`${id}-wood`" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style="stop-color: var(--color-wood-dark)" />
          <stop offset="0.45" style="stop-color: var(--color-wood-light)" />
          <stop offset="0.6" style="stop-color: var(--color-wood)" />
          <stop offset="1" style="stop-color: var(--color-wood-dark)" />
        </linearGradient>
        <pattern :id="`${id}-grain`" width="40" height="18" patternUnits="userSpaceOnUse">
          <path d="M0 6 Q10 3 20 6 T40 6 M0 13 Q12 10 22 14 T40 12" class="fill-none stroke-wood-grain" stroke-width="0.8" opacity="0.35" />
        </pattern>
        <radialGradient :id="`${id}-metal`" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" style="stop-color: var(--color-metal-light)" />
          <stop offset="0.6" style="stop-color: var(--color-metal)" />
          <stop offset="1" style="stop-color: var(--color-metal-dark)" />
        </radialGradient>
      </defs>

      <!-- Meter: too low ◀ ● ▶ too high, green in the middle. -->
      <g data-testid="tuner-headstock-meter">
        <rect :x="C - BAR.half" :y="BAR.y" :width="2 * BAR.half" :height="BAR.h" :rx="BAR.h / 2" class="fill-base-300" />
        <rect :x="C - 5" :y="BAR.y" width="10" :height="BAR.h" class="fill-success/60" />
        <line
          v-for="x in [-0.5, 0.5]"
          :key="x"
          :x1="C + x * BAR.half"
          :x2="C + x * BAR.half"
          :y1="BAR.y"
          :y2="BAR.y + BAR.h"
          class="stroke-base-content/30"
        />
        <circle :cx="dotX" :cy="BAR.y + BAR.h / 2" r="10" :class="ZONE_FILLS[zone]" class="transition-all duration-150" />
        <g v-if="labels" data-testid="tuner-scale-labels">
          <text :x="C" :y="BAR.y - 8" text-anchor="middle" class="fill-base-content text-[12px] font-semibold">{{ target ?? '▼' }}</text>
          <text :x="C - BAR.half" :y="BAR.y + 28" text-anchor="start" class="fill-base-content/70 text-[11px] font-medium">
            ◀ {{ t('tuner.scale.low') }}
          </text>
          <text :x="C + BAR.half" :y="BAR.y + 28" text-anchor="end" class="fill-base-content/70 text-[11px] font-medium">
            {{ t('tuner.scale.high') }} ▶
          </text>
        </g>
      </g>

      <!-- Neck with the first fret, then the plate. -->
      <rect
        :x="shape.nut.left - 2"
        :y="plateBottom - 2"
        :width="shape.nut.right - shape.nut.left + 4"
        :height="H - plateBottom + 2"
        class="fill-wood-dark"
      />
      <line :x1="shape.nut.left - 2" :x2="shape.nut.right + 2" :y1="H - 8" :y2="H - 8" class="stroke-metal" stroke-width="2.5" />
      <path :d="shape.plate(PLATE_TOP, plateBottom)" :fill="`url(#${id}-wood)`" class="stroke-wood-grain" stroke-width="1.5" />
      <path :d="shape.plate(PLATE_TOP, plateBottom)" :fill="`url(#${id}-grain)`" />
      <g v-if="shape.scroll" class="stroke-wood-grain" stroke-width="1.5">
        <circle :cx="C" :cy="PLATE_TOP - 4" r="17" :fill="`url(#${id}-wood)`" />
        <path :d="`M ${C} ${PLATE_TOP - 4} m -9 0 a 9 9 0 1 1 9 9 a 5 5 0 1 1 -5 -5`" class="fill-none" />
      </g>
      <rect :x="shape.nut.left - 2" :y="nutY - 4" :width="shape.nut.right - shape.nut.left + 4" height="7" rx="2" class="fill-bone" />

      <!-- Keys: shaft to the post, the key outside; a ring marks the string being tuned or a tuned one. -->
      <g v-for="s in strings" :key="`k${s.string}`">
        <line :x1="s.keyX" :y1="s.y" :x2="s.x2" :y2="s.y" class="stroke-metal-dark" :stroke-width="key.shaft" stroke-linecap="round" />
        <rect
          v-if="key.housing"
          :x="s.housingX - 7"
          :y="s.y - 7"
          width="14"
          height="14"
          rx="3"
          :fill="fills.metal"
          class="stroke-metal-dark"
        />
        <ellipse :cx="s.keyX" :cy="s.y" :rx="shape.keySize.rx" :ry="shape.keySize.ry" :fill="fills[key.fill]" class="stroke-metal-dark" />
        <ellipse
          :cx="s.keyX"
          :cy="s.y"
          :rx="shape.keySize.rx + 5"
          :ry="shape.keySize.ry + 5"
          class="fill-none transition-colors"
          :class="rings[s.state]"
          stroke-width="3"
        />
        <circle :cx="s.x2" :cy="s.y" r="5.5" :fill="fills.metal" class="stroke-metal-dark" />
      </g>

      <!-- Strings from the nut to their posts, and on down the neck. -->
      <g v-for="s in strings" :key="`s${s.string}`" :class="strokes[s.state]" class="transition-colors" :stroke-width="WIDTHS[s.state]">
        <line :x1="s.x1" :y1="nutY" :x2="s.x2" :y2="s.y" />
        <line :x1="s.x1" :y1="nutY" :x2="s.x1" :y2="H" />
      </g>
    </svg>
  </div>
</template>
