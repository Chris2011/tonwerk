<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Outcome } from './engine/match';
import { DRUMS, type Target } from './engine/targets';
import { NOTE_LOOKS } from './stringNotes';

/**
 * Drum lanes: one lane per drum – kick, snare, hi-hat, tom, cymbal – and every hit falls down its lane towards the hit
 * line at the bottom, coloured by how it ended.
 */
const { targets, outcomes, now } = defineProps<{
  targets: readonly Target[];
  outcomes: ReadonlyMap<number, Outcome>;
  /** Song time at the hit line, ms. */
  now: number;
}>();
const { t } = useI18n();

/** One second of song is this many pixels high. */
const PX_PER_MS = 0.15;
const lane = (index: number) => `${((index + 0.5) / DRUMS.length) * 100}%`;
const hits = computed(() =>
  targets.flatMap((target) => (target.kind === 'hit' ? [{ target: target.id, time: target.time, lane: DRUMS.indexOf(target.drum) }] : [])),
);
const look = (target: number) => NOTE_LOOKS[outcomes.get(target)?.result ?? 'open'];
</script>

<template>
  <div
    class="rounded-box bg-base-200 border-base-300 relative h-72 w-full overflow-hidden border"
    role="img"
    :aria-label="t('play-along.page.drums')"
    data-testid="drum-lanes"
  >
    <div v-for="(drum, index) in DRUMS" :key="drum" class="bg-base-content/15 absolute inset-y-0 w-px" :style="{ left: lane(index) }" />
    <!-- shortcut: every hit is in the DOM and only the layer moves; draw just the visible ones for very long songs -->
    <div class="absolute inset-x-0 bottom-6 h-0" :style="{ transform: `translateY(${now * PX_PER_MS}px)` }">
      <div v-memo="[hits, outcomes.size]">
        <div
          v-for="hit in hits"
          :key="hit.target"
          class="absolute h-3 w-12 -translate-x-1/2 translate-y-1/2 rounded-full"
          :class="look(hit.target)"
          :style="{ left: lane(hit.lane), bottom: `${hit.time * PX_PER_MS}px` }"
          :data-target="hit.target"
          :data-drum="DRUMS[hit.lane]"
          data-testid="drum-hit"
        />
      </div>
    </div>
    <div class="bg-primary absolute inset-x-0 bottom-6 h-1" />
    <!-- above the hits that have passed the line -->
    <div class="bg-base-200 absolute inset-x-0 bottom-0 h-6">
      <span
        v-for="(drum, index) in DRUMS"
        :key="drum"
        class="absolute -translate-x-1/2 text-xs font-semibold opacity-70"
        :style="{ left: lane(index) }"
        >{{ t(`play-along.drums.${drum}`) }}</span
      >
    </div>
  </div>
</template>
