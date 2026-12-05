<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Outcome } from './engine/match';
import { placeOnStrings, type Target } from './engine/targets';

/**
 * The note highway (guitar, bass): one lane per string, lowest on the left, tilted away like a road. Every note comes
 * down its string's lane towards the hit line with its fret on it; a chord comes as several at the same height.
 * Coloured by how it ended.
 */
const { targets, outcomes, now, tuning, names } = defineProps<{
  targets: readonly Target[];
  outcomes: ReadonlyMap<number, Outcome>;
  /** Song time at the hit line, ms. */
  now: number;
  /** MIDI note per string, lowest first. */
  tuning: readonly number[];
  /** The strings' note names, lowest first ("E", "A" …). */
  names: readonly string[];
}>();
const { t } = useI18n();

/** One second of song is this many pixels long (the road is tilted, so it looks shorter). */
const PX_PER_MS = 0.15;
const lane = (string: number) => `${((string + 0.5) / tuning.length) * 100}%`;
/** Every note on its string: as the tab writes it, else placed like a beginner plays it. */
const gems = computed(() =>
  targets.flatMap((target) => {
    const pitches = target.kind === 'note' ? [target.pitch] : target.kind === 'chord' ? target.pitches : [];
    const frets = target.frets ?? placeOnStrings(pitches, tuning);
    return frets
      .filter((f) => f.string < tuning.length)
      .map((f) => ({ id: `${target.id}-${f.string}`, target: target.id, ...f, time: target.time, duration: target.duration }));
  }),
);
const LOOKS = {
  open: 'bg-info text-info-content',
  hit: 'bg-success text-success-content',
  wrong: 'bg-warning text-warning-content',
  missed: 'bg-base-content/20 text-base-content/60',
} as const;
const look = (target: number) => LOOKS[outcomes.get(target)?.result ?? 'open'];
</script>

<template>
  <div
    class="rounded-box bg-base-200 border-base-300 relative h-72 w-full overflow-hidden border [perspective:600px]"
    role="img"
    :aria-label="t('play-along.page.highway')"
    data-testid="note-highway"
  >
    <!-- the road: three times as long as the box, tilted back from the hit line at its bottom; the notes stand up on it -->
    <div class="absolute inset-x-[8%] bottom-6 h-[300%] origin-bottom [transform-style:preserve-3d] [transform:rotateX(50deg)]">
      <div
        v-for="(name, string) in names"
        :key="string"
        class="bg-base-content/20 absolute inset-y-0 w-px"
        :style="{ left: lane(string) }"
        :data-string="name"
      />
      <!-- shortcut: every note is in the DOM and only the layer moves; draw just the visible ones for very long songs -->
      <div class="absolute inset-x-0 bottom-0 h-0 [transform-style:preserve-3d]" :style="{ transform: `translateY(${now * PX_PER_MS}px)` }">
        <div v-memo="[gems, outcomes.size]" class="[transform-style:preserve-3d]">
          <template v-for="gem in gems" :key="gem.id">
            <div
              class="absolute w-2 -translate-x-1/2 rounded-sm opacity-60"
              :class="look(gem.target)"
              :style="{ left: lane(gem.string), bottom: `${gem.time * PX_PER_MS}px`, height: `${gem.duration * PX_PER_MS}px` }"
            />
            <div
              class="absolute flex size-8 -translate-x-1/2 origin-bottom items-center justify-center rounded-md text-sm font-bold [transform:rotateX(-50deg)]"
              :class="look(gem.target)"
              :style="{ left: lane(gem.string), bottom: `${gem.time * PX_PER_MS}px` }"
              :data-target="gem.target"
              :data-string="gem.string"
              data-testid="highway-note"
            >
              {{ gem.fret }}
            </div>
          </template>
        </div>
      </div>
      <div class="bg-primary absolute inset-x-0 bottom-0 h-1" />
    </div>
    <div class="absolute inset-x-[8%] bottom-0 h-6">
      <span
        v-for="(name, string) in names"
        :key="string"
        class="absolute -translate-x-1/2 text-xs font-semibold opacity-70"
        :style="{ left: lane(string) }"
        >{{ name }}</span
      >
    </div>
  </div>
</template>
