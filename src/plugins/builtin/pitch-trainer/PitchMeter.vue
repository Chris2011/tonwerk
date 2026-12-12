<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { HOLD_S } from './trainer';

/** How far off the pitch is: a needle on a scale from a semitone low to a semitone high, the near zone green. */
const { cents, tolerance, held } = defineProps<{ cents: number | null; tolerance: number; held: number }>();
const { t } = useI18n();

const at = (c: number) => `${50 + Math.max(-100, Math.min(100, c)) / 2}%`;
const near = computed(() => cents !== null && Math.abs(cents) <= tolerance);
const hint = computed(() => {
  if (cents === null) {
    return t('pitch-trainer.meter.nothing');
  }
  if (near.value) {
    return t('pitch-trainer.meter.hold');
  }
  return t(cents < 0 ? 'pitch-trainer.meter.higher' : 'pitch-trainer.meter.lower');
});
</script>

<template>
  <div class="space-y-2" data-testid="pitch-meter">
    <div class="relative h-10 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
      <div class="absolute inset-y-0 bg-success/30" :style="{ left: at(-tolerance), right: `${100 - parseFloat(at(tolerance))}%` }"></div>
      <div class="absolute inset-y-0 w-px bg-base-content/40" style="left: 50%"></div>
      <div
        v-if="cents !== null"
        class="absolute inset-y-1 w-2 -translate-x-1/2 rounded-full transition-[left] duration-75"
        :class="near ? 'bg-success' : 'bg-warning'"
        :style="{ left: at(cents) }"
      ></div>
    </div>
    <p class="text-center text-lg font-semibold" role="status" data-testid="pitch-hint">
      {{ hint
      }}<span v-if="cents !== null" class="ms-2 text-sm tabular-nums opacity-70">{{ cents > 0 ? '+' : '' }}{{ Math.round(cents) }} ct</span>
    </p>
    <progress class="sr-only" :value="held" :max="HOLD_S"></progress>
    <div class="h-1.5 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
      <div class="h-full bg-success transition-[width] duration-75" :style="{ width: `${Math.min(1, held / HOLD_S) * 100}%` }"></div>
    </div>
  </div>
</template>
