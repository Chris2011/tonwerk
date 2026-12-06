<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Outcome } from './engine/match';
import type { Target } from './engine/targets';
import { NOTE_LOOKS, stringNotes } from './stringNotes';

/**
 * The tab scrolling from right to left (guitar, bass): one line per string, the highest on top as in a tab, every
 * note's fret on its string moving towards the hit line on the left. Coloured by how it ended.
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

/** One second of song is this many pixels wide. */
const PX_PER_MS = 0.15;
/** The highest string on top, as a tab writes it. */
const line = (string: number) => `${((tuning.length - string - 0.5) / tuning.length) * 100}%`;
const notes = computed(() => stringNotes(targets, tuning));
const look = (target: number) => NOTE_LOOKS[outcomes.get(target)?.result ?? 'open'];
</script>

<template>
  <div
    class="rounded-box bg-base-200 border-base-300 relative h-56 w-full overflow-hidden border"
    role="img"
    :aria-label="t('play-along.page.tab')"
    data-testid="tab-scroll"
  >
    <div class="absolute inset-y-4 right-0 left-8 overflow-hidden">
      <div
        v-for="(name, string) in names"
        :key="string"
        class="bg-base-content/20 absolute inset-x-0 h-px"
        :style="{ top: line(string) }"
        :data-string="name"
      />
      <!-- the hit line: a fifth in from the left, so the notes just played stay in sight a moment -->
      <div class="bg-primary absolute inset-y-0 left-[20%] w-1 -translate-x-1/2" />
      <!-- shortcut: every note is in the DOM and only the layer moves; draw just the visible ones for very long songs -->
      <div class="absolute inset-y-0 left-[20%] w-0" :style="{ transform: `translateX(${-now * PX_PER_MS}px)` }">
        <div v-memo="[notes, outcomes.size]">
          <template v-for="note in notes" :key="note.id">
            <div
              class="absolute h-1 -translate-y-1/2 rounded-sm opacity-50"
              :class="look(note.target)"
              :style="{ top: line(note.string), left: `${note.time * PX_PER_MS}px`, width: `${note.duration * PX_PER_MS}px` }"
            />
            <div
              class="absolute flex h-6 min-w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-md px-1 text-sm font-bold"
              :class="look(note.target)"
              :style="{ top: line(note.string), left: `${note.time * PX_PER_MS}px` }"
              :data-target="note.target"
              :data-string="note.string"
              data-testid="tab-note"
            >
              {{ note.fret }}
            </div>
          </template>
        </div>
      </div>
    </div>
    <div class="absolute inset-y-4 left-0 w-8">
      <span
        v-for="(name, string) in names"
        :key="string"
        class="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 text-xs font-semibold opacity-70"
        :style="{ top: line(string) }"
        >{{ name }}</span
      >
    </div>
  </div>
</template>
