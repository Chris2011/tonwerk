<script setup lang="ts">
import { useRafFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { BPM_RANGE } from './metronomeController';

/**
 * A pendulum like on a wind-up metronome. It swings once per beat and passes the middle exactly when the
 * click sounds: the angle comes from the transport's position on the audio clock, read once per frame.
 * The weight slides up for slow tempos and down for fast ones, as on the real thing.
 */
const { position, playing, bpm } = defineProps<{ position: () => number; playing: boolean; bpm: number }>();

/** Largest swing to each side, in degrees. */
const SWING = 28;
const angle = shallowRef(0);
useRafFn(() => {
  angle.value = playing ? SWING * Math.sin(Math.PI * position()) : 0;
});

/** Weight height on the rod (SVG units): 40 at the slowest tempo, 120 at the fastest. */
const weightY = computed(() => 40 + ((bpm - BPM_RANGE.min) / (BPM_RANGE.max - BPM_RANGE.min)) * 80);
// Stopping lets the rod swing back to the middle instead of jumping; while running every frame sets it.
const MOTION = { true: '', false: 'transition-transform duration-500 ease-out' } as const;
</script>

<template>
  <svg viewBox="0 0 200 190" class="mx-auto h-32 w-auto sm:h-40" aria-hidden="true" data-testid="metronome-pendulum">
    <!-- Housing: a pyramid with the scale behind the rod. -->
    <path d="M70 10 L130 10 L170 180 L30 180 Z" class="fill-base-200 stroke-base-300" stroke-width="2" />
    <path d="M100 30 L100 160" class="stroke-base-300" stroke-width="2" stroke-dasharray="2 6" />
    <g
      :style="{ transform: `rotate(${angle}deg)`, transformOrigin: '100px 165px' }"
      :class="MOTION[`${playing}`]"
      data-testid="metronome-rod"
    >
      <line x1="100" y1="165" x2="100" y2="22" class="stroke-base-content" stroke-width="3" stroke-linecap="round" />
      <rect x="88" :y="weightY - 9" width="24" height="18" rx="4" class="fill-primary" />
    </g>
    <circle cx="100" cy="165" r="6" class="fill-base-content" />
  </svg>
</template>
