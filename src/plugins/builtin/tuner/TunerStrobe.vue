<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import { tuneZone, ZONE_FILLS } from './zones';

/**
 * Strobe view (pro mode): stripes drift right when the string is too high, left when too low, and stand
 * still when it is in tune. Three bands with different stripe widths, like a mechanical strobe tuner;
 * the finer the band, the slower it moves, so small deviations show in the wide band first.
 */
const { cents, inTune = false } = defineProps<{ cents: number | null; inTune?: boolean }>();
const { t } = useI18n();
const id = useId();

const W = 300;
const BAND_H = 22;
/** Stripe period per band (px) and drift per cent and second (px). */
const BANDS = [
  { period: 48, speed: 6 },
  { period: 24, speed: 3 },
  { period: 12, speed: 1.5 },
] as const;

const offsets = shallowRef(BANDS.map(() => 0));
useRafFn(({ delta }) => {
  if (cents === null) {
    return;
  }
  const c = Math.max(-50, Math.min(50, cents));
  offsets.value = BANDS.map((band, i) => (offsets.value[i]! + (c * band.speed * delta) / 1000) % band.period);
});

const zone = computed(() => tuneZone(cents, inTune));
</script>

<template>
  <div aria-hidden="true" data-testid="tuner-strobe">
    <svg :viewBox="`0 0 ${W} ${BANDS.length * (BAND_H + 6)}`" class="mx-auto w-full max-w-sm">
      <defs>
        <pattern
          v-for="(band, i) in BANDS"
          :id="`${id}-band-${i}`"
          :key="i"
          :width="band.period"
          :height="BAND_H"
          patternUnits="userSpaceOnUse"
          :patternTransform="`translate(${offsets[i]} 0)`"
        >
          <rect :width="band.period / 2" :height="BAND_H" :class="ZONE_FILLS[zone]" />
        </pattern>
      </defs>
      <rect
        v-for="(_, i) in BANDS"
        :key="i"
        x="0"
        :y="i * (BAND_H + 6)"
        :width="W"
        :height="BAND_H"
        rx="4"
        :fill="`url(#${id}-band-${i})`"
        class="stroke-base-content/20"
      />
    </svg>
    <div class="mt-1 flex justify-between text-xs font-medium opacity-70">
      <span>◀ {{ t('tuner.scale.low') }}</span>
      <span>{{ t('tuner.scale.high') }} ▶</span>
    </div>
  </div>
</template>
