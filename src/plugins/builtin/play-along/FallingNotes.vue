<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { BLACK_WIDTH, pianoKeys } from '@/shared/ui';
import type { Outcome } from './engine/match';
import type { Target } from './engine/targets';

/**
 * Falling notes (piano): every target falls towards the hit line at the bottom, one bar per key, over the keys of
 * `from` … `to` (lined up with a keyboard of the same range below). Coloured by how it ended.
 */
const { targets, outcomes, now, from, to } = defineProps<{
  targets: readonly Target[];
  outcomes: ReadonlyMap<number, Outcome>;
  /** Song time at the hit line, ms. */
  now: number;
  from: number;
  to: number;
}>();
const { t } = useI18n();

/** One second of song is this many pixels high. */
const PX_PER_MS = 0.15;
const layout = computed(() => pianoKeys(from, to));
const percent = (x: number) => `${(x / layout.value.whiteCount) * 100}%`;
/** One bar per pitch: a chord falls as several bars at the same height. */
const bars = computed(() =>
  targets.flatMap((target) => {
    const pitches = target.kind === 'note' ? [target.pitch] : target.kind === 'chord' ? target.pitches : [];
    return pitches.flatMap((pitch) => {
      const key = layout.value.keys.find((k) => k.midi === pitch);
      return key ? [{ id: `${target.id}-${pitch}`, target: target.id, key, time: target.time, duration: target.duration }] : [];
    });
  }),
);
/** Width of a key and the gap left either side of its bar, in white-key widths. */
const KINDS = { white: { width: 1, gap: 0.1 }, black: { width: BLACK_WIDTH, gap: 0.05 } } as const;
const LOOKS = {
  open: 'bg-info',
  hit: 'bg-success',
  wrong: 'bg-warning',
  missed: 'bg-base-content/20',
} as const;
const look = (target: number) => LOOKS[outcomes.get(target)?.result ?? 'open'];
</script>

<template>
  <div
    class="rounded-box bg-base-200 border-base-300 relative h-72 w-full overflow-hidden border"
    role="img"
    :aria-label="t('play-along.page.falling')"
    data-testid="falling-notes"
  >
    <!-- shortcut: every note is in the DOM and only the layer moves; draw just the visible ones for very long songs -->
    <div class="absolute inset-x-0 bottom-0 h-0" :style="{ transform: `translateY(${now * PX_PER_MS}px)` }">
      <div v-memo="[bars, outcomes.size]">
        <div
          v-for="bar in bars"
          :key="bar.id"
          class="absolute rounded-sm"
          :class="look(bar.target)"
          :style="{
            left: percent(bar.key.x + KINDS[bar.key.kind].gap),
            width: percent(KINDS[bar.key.kind].width - 2 * KINDS[bar.key.kind].gap),
            bottom: `${bar.time * PX_PER_MS}px`,
            height: `${Math.max(bar.duration * PX_PER_MS - 2, 6)}px`,
          }"
          :data-target="bar.target"
          data-testid="falling-note"
        />
      </div>
    </div>
    <div class="bg-primary absolute inset-x-0 bottom-0 h-1" />
  </div>
</template>
