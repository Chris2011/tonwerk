<script setup lang="ts">
import { computed, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import HeadKeyClover from './HeadKeyClover.vue';
import HeadKeyPearl from './HeadKeyPearl.vue';
import HeadKeyPeg from './HeadKeyPeg.vue';
import HeadKeyTulip from './HeadKeyTulip.vue';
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
  pitches,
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
  /** MIDI notes of the strings: lower strings are drawn thicker. */
  pitches: readonly number[];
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
const KEYS = { tulip: HeadKeyTulip, clover: HeadKeyClover, peg: HeadKeyPeg, pearl: HeadKeyPearl } as const;
/** Keys point outward, so their parts are drawn toward the plate: +1 on the left side, −1 on the right. */
const INWARD = { left: 1, right: -1 } as const;
const SIDES = { left: 'order-1 items-end', right: 'order-3 items-start' } as const;

const shape = computed(() => shapeOf(instrument));
const layout = computed(() => headstockLayout(notes.length, shape.value.layout));
const rowY = (row: number) => PLATE_TOP + 34 + row * ROW;
const plateBottom = computed(() => rowY(layout.value.rows - 1) + 40);
const nutY = computed(() => plateBottom.value + 4);
const H = computed(() => nutY.value + 46);

const zone = computed(() => tuneZone(cents, inTune));
const dotX = computed(() => C + (Math.max(-50, Math.min(50, cents ?? 0)) / 50) * BAR.half);
const url = (name: string) => `url(#${id}-${name})`;
const FACES = computed(() => ({ veneer: url('veneer'), maple: url('maple'), wood: url('wood') }));
const EDGES = { binding: { class: 'stroke-maple-light', width: 2.5 }, plain: { class: 'stroke-wood-grain/60', width: 1.2 } } as const;
/** Open strings in a colour that shows on the face: light on dark veneer, darker on maple and wood. */
const STRING_COLOURS = { veneer: 'stroke-metal', maple: 'stroke-metal-dark', wood: 'stroke-metal-light' } as const;
const strokes = computed(() => ({ active: ZONE_STROKES[zone.value], tuned: 'stroke-success', open: STRING_COLOURS[shape.value.face] }));
const rings = computed(() => ({ active: ZONE_STROKES[zone.value], tuned: 'stroke-success', open: 'stroke-transparent' }));

const nutX = (index: number) => {
  const { left, right } = shape.value.nut;
  const n = notes.length;
  return n === 1 ? C : left + 7 + (index * (right - left - 14)) / (n - 1);
};
/** Thickest string = the lowest one. */
const gaugeOf = (index: number) => {
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  const share = high === low ? 0.5 : (high - pitches[index]!) / (high - low);
  return 0.9 + (shape.value.gauge - 0.9) * share;
};
const strings = computed(() =>
  layout.value.pegs.map((peg) => ({
    ...peg,
    x1: nutX(peg.string),
    x2: shape.value.postX[peg.side],
    keyX: shape.value.keyX[peg.side],
    dir: INWARD[peg.side],
    y: rowY(peg.row),
    width: gaugeOf(peg.string),
    state: stringState(peg.string, active, tuned),
  })),
);
const columns = computed(() =>
  (['left', 'right'] as const).map((side) => ({
    side,
    slots: Array.from({ length: layout.value.rows }, (_, row) => layout.value.pegs.find((p) => p.side === side && p.row === row) ?? null),
  })),
);
const spacer = computed(() => rowY(0) - ROW / 2);
const plate = computed(() => shape.value.plate(PLATE_TOP, plateBottom.value));
/** The retainer presses the two highest strings down a little above the nut: where those strings run there. */
const RETAINER_RISE = 34;
const retainer = computed(() => {
  const xs = strings.value
    .filter((s) => s.string >= notes.length - 2)
    .map((s) => s.x1 + ((s.x2 - s.x1) * RETAINER_RISE) / (nutY.value - s.y));
  return { x: Math.min(...xs) - 5, width: Math.max(...xs) - Math.min(...xs) + 10, y: nutY.value - RETAINER_RISE - 3 };
});
</script>

<template>
  <div
    class="flex items-start justify-center gap-1"
    role="group"
    :aria-label="t('tuner.strings')"
    data-testid="tuner-headstock"
    data-tour="tuner-strings"
  >
    <template v-for="column in columns" :key="column.side">
      <div :class="SIDES[column.side]" class="flex min-w-14 flex-col">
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
            <span v-if="tuned.includes(peg.string)" aria-hidden="true">✓</span>
            <span v-else-if="peg.string === active && hint" aria-hidden="true">{{ hint }}</span>
          </TwButton>
        </div>
      </div>
    </template>

    <svg :viewBox="`0 0 ${W} ${H}`" :width="W" :height="H" class="order-2 shrink-0" aria-hidden="true">
      <defs>
        <linearGradient :id="`${id}-veneer`" x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0" style="stop-color: var(--color-veneer)" />
          <stop offset="0.5" style="stop-color: var(--color-veneer-light)" />
          <stop offset="1" style="stop-color: var(--color-veneer)" />
        </linearGradient>
        <linearGradient :id="`${id}-maple`" x1="0" y1="0" x2="1" y2="0.3">
          <stop offset="0" style="stop-color: var(--color-maple)" />
          <stop offset="0.45" style="stop-color: var(--color-maple-light)" />
          <stop offset="1" style="stop-color: var(--color-maple)" />
        </linearGradient>
        <linearGradient :id="`${id}-wood`" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style="stop-color: var(--color-wood-dark)" />
          <stop offset="0.45" style="stop-color: var(--color-wood-light)" />
          <stop offset="1" style="stop-color: var(--color-wood-dark)" />
        </linearGradient>
        <linearGradient :id="`${id}-gloss`" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="white" stop-opacity="0.28" />
          <stop offset="0.35" stop-color="white" stop-opacity="0.05" />
          <stop offset="1" stop-color="white" stop-opacity="0" />
        </linearGradient>
        <pattern :id="`${id}-grain`" width="46" height="16" patternUnits="userSpaceOnUse">
          <path d="M0 5 Q12 2 23 5 T46 5 M0 12 Q14 9 25 13 T46 11" class="fill-none stroke-wood-grain" stroke-width="0.7" opacity="0.25" />
        </pattern>
        <radialGradient :id="`${id}-metal`" cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" style="stop-color: var(--color-metal-light)" />
          <stop offset="0.55" style="stop-color: var(--color-metal)" />
          <stop offset="1" style="stop-color: var(--color-metal-dark)" />
        </radialGradient>
        <filter :id="`${id}-shadow`" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity="0.35" />
        </filter>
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

      <!-- Fingerboard with frets below the nut. -->
      <rect
        :x="shape.nut.left - 3"
        :y="plateBottom - 2"
        :width="shape.nut.right - shape.nut.left + 6"
        :height="H - plateBottom + 2"
        class="fill-ebony"
      />
      <line
        v-for="fy in [H - 22, H - 4]"
        :key="fy"
        :x1="shape.nut.left - 3"
        :x2="shape.nut.right + 3"
        :y1="fy"
        :y2="fy"
        class="stroke-metal"
        stroke-width="2.2"
      />

      <!-- The plate: face, grain, gloss, edge; the violin's scroll and open peg box. -->
      <g :filter="url('shadow')">
        <path :d="plate" :fill="FACES[shape.face]" />
      </g>
      <path :d="plate" :fill="url('grain')" />
      <path :d="plate" :fill="url('gloss')" />
      <path :d="plate" class="fill-none" :class="EDGES[shape.edge].class" :stroke-width="EDGES[shape.edge].width" />
      <g v-if="shape.scroll">
        <rect
          :x="shape.postX.left + 4"
          :y="PLATE_TOP + 18"
          :width="shape.postX.right - shape.postX.left - 8"
          :height="plateBottom - PLATE_TOP - 24"
          rx="4"
          class="fill-ebony/80"
        />
        <circle :cx="C" :cy="PLATE_TOP - 6" r="19" :fill="FACES.maple" :filter="url('shadow')" />
        <path
          :d="`M ${C} ${PLATE_TOP - 6} m -12 0 a 12 12 0 1 1 12 12 a 8 8 0 1 1 -8 -8 a 4 4 0 1 1 4 4`"
          class="fill-none stroke-wood-dark"
          stroke-width="1.6"
        />
      </g>

      <!-- Keys and posts; a ring marks the string being tuned or a tuned one. -->
      <g v-for="s in strings" :key="`k${s.string}`">
        <component
          :is="KEYS[shape.key]"
          :x="s.keyX"
          :y="s.y"
          :post-x="s.x2"
          :dir="s.dir"
          :rx="shape.keySize.rx"
          :ry="shape.keySize.ry"
          :metal="url('metal')"
        />
        <ellipse
          :cx="s.keyX"
          :cy="s.y"
          :rx="shape.keySize.rx + 6"
          :ry="shape.keySize.ry + 6"
          class="fill-none transition-colors"
          :class="rings[s.state]"
          stroke-width="3"
        />
        <circle :cx="s.x2" :cy="s.y" r="7" :fill="url('metal')" class="stroke-metal-dark" stroke-width="0.8" />
        <circle :cx="s.x2" :cy="s.y" r="3.2" class="fill-metal-dark" />
      </g>

      <!-- Strings from the nut to their posts, and on down the fingerboard; a retainer behind the nut. -->
      <g v-for="s in strings" :key="`s${s.string}`" :class="strokes[s.state]" class="transition-colors" :stroke-width="s.width">
        <line :x1="s.x1" :y1="nutY" :x2="s.x2" :y2="s.y" />
        <line :x1="s.x1" :y1="nutY" :x2="s.x1" :y2="H" />
      </g>
      <rect
        :x="shape.nut.left - 3"
        :y="nutY - 4"
        :width="shape.nut.right - shape.nut.left + 6"
        height="8"
        rx="2"
        class="fill-bone stroke-pearl-shade"
        stroke-width="0.6"
      />
      <rect
        v-if="shape.retainer"
        :x="retainer.x"
        :y="retainer.y"
        :width="retainer.width"
        height="6"
        rx="3"
        :fill="url('metal')"
        class="stroke-metal-dark"
        stroke-width="0.6"
      />
    </svg>
  </div>
</template>
