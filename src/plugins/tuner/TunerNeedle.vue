<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * Gauge from −50 to +50 cents, labelled with the cents and "too low" / "too high" at the ends; the needle
 * turns green within the in-tune zone. Hidden from screen readers: the view says the same in words.
 */
const {
  cents,
  inTune = false,
  labels = true,
} = defineProps<{
  cents: number | null;
  inTune?: boolean;
  /** Numbers and "too low/too high" on the scale; the gauge itself always shows. */
  labels?: boolean;
}>();
const { t } = useI18n();

const CX = 100;
const CY = 110;
const R = 90;
const DEG_PER_CENT = 0.9; // ±50 cents = ±45°

const xy = (at: number, r: number) => {
  const a = (at * DEG_PER_CENT * Math.PI) / 180;
  return { x: CX + r * Math.sin(a), y: CY - r * Math.cos(a) };
};
const arc = (from: number, to: number, r = R) => {
  const [a, b] = [xy(from, r), xy(to, r)];
  return `M ${a.x} ${a.y} A ${r} ${r} 0 0 1 ${b.x} ${b.y}`;
};
const TICKS = [-50, -25, 0, 25, 50].map((c) => ({
  c,
  outer: xy(c, R - 12),
  inner: xy(c, R - 20),
  label: xy(c, R + 13),
  text: c > 0 ? `+${c}` : c < 0 ? `−${-c}` : '0',
}));

const angle = computed(() => (cents === null ? 0 : Math.max(-50, Math.min(50, cents)) * DEG_PER_CENT));
const TONES = { silent: 'stroke-base-content/30', inTune: 'stroke-success', close: 'stroke-warning', far: 'stroke-error' } as const;
const zone = computed<keyof typeof TONES>(() => {
  if (cents === null) {
    return 'silent';
  }
  if (inTune) {
    return 'inTune';
  }
  return Math.abs(cents) <= 15 ? 'close' : 'far';
});
</script>

<template>
  <svg viewBox="0 -8 200 140" class="mx-auto w-full max-w-sm" aria-hidden="true">
    <path :d="arc(-50, 50)" class="fill-none stroke-base-300" stroke-width="10" stroke-linecap="round" />
    <path :d="arc(-3, 3)" class="fill-none stroke-success" stroke-width="10" />
    <line
      v-for="tick in TICKS"
      :key="tick.c"
      :x1="tick.outer.x"
      :y1="tick.outer.y"
      :x2="tick.inner.x"
      :y2="tick.inner.y"
      class="stroke-base-content/40"
      stroke-width="2"
    />
    <g v-if="labels" data-testid="tuner-scale-labels">
      <text
        v-for="tick in TICKS"
        :key="`l${tick.c}`"
        :x="tick.label.x"
        :y="tick.label.y"
        text-anchor="middle"
        dominant-baseline="middle"
        class="fill-base-content/60 text-[9px] tabular-nums"
      >
        {{ tick.text }}
      </text>
      <text x="22" y="124" text-anchor="start" class="fill-base-content/70 text-[10px] font-medium">♭ {{ t('tuner.scale.low') }}</text>
      <text x="178" y="124" text-anchor="end" class="fill-base-content/70 text-[10px] font-medium">{{ t('tuner.scale.high') }} ♯</text>
    </g>
    <g class="transition-transform duration-150 ease-out" :style="{ transform: `rotate(${angle}deg)`, transformOrigin: `${CX}px ${CY}px` }">
      <line :x1="CX" :y1="CY" :x2="CX" :y2="CY - R + 4" :class="TONES[zone]" stroke-width="4" stroke-linecap="round" />
    </g>
    <circle :cx="CX" :cy="CY" r="6" class="fill-base-content" />
  </svg>
</template>
