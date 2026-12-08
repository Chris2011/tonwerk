<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Outcome } from './engine/match';
import type { Target } from './engine/targets';
import { NOTE_LOOKS } from './stringNotes';

/** A syllable or word of the lyrics in song time (ms). */
export interface TimedLyric {
  time: number;
  text: string;
  line?: boolean;
}
/** How high the player sang or played (MIDI with cents, null: silence) in song time (ms). */
export interface SungPoint {
  time: number;
  pitch: number | null;
}

/**
 * A melody of one voice – sung, blown, bowed: the melody as bars moving from right to left towards the line on the left – higher notes higher –, the
 * pitch the player sings or plays as a line of dots over them (moved to the octave of the melody: the octave does not count), and
 * the words below, the line being sung with what is sung so far marked.
 */
const { targets, outcomes, now, lyrics, sung } = defineProps<{
  targets: readonly Target[];
  outcomes: ReadonlyMap<number, Outcome>;
  /** Song time at the line, ms. */
  now: number;
  lyrics: readonly TimedLyric[];
  sung: readonly SungPoint[];
}>();
const { t } = useI18n();

/** One second of song is this many pixels wide. */
const PX_PER_MS = 0.12;
/** The line sits this far from the left: what was sung stays in view a little. */
const LINE_PX = 96;
/** The melody's notes; two at once (a chord) show the top one. */
const notes = computed(() =>
  targets.flatMap(({ id, time, duration, ...tg }) => {
    const pitch = tg.kind === 'note' ? tg.pitch : tg.kind === 'chord' ? Math.max(...tg.pitches) : undefined;
    return pitch === undefined ? [] : [{ id, time, duration, pitch }];
  }),
);
/** The pitches shown, a step of room above and below. */
const range = computed(() => {
  const pitches = notes.value.map((n) => n.pitch);
  const low = Math.min(...pitches, 60) - 2;
  return { low, span: Math.max(...pitches, 60) + 2 - low };
});
const top = (pitch: number) => `${(1 - (pitch - range.value.low) / range.value.span) * 100}%`;
const look = (target: number) => NOTE_LOOKS[outcomes.get(target)?.result ?? 'open'];
/** Each sung point in the octave of the melody note nearest to it in time. */
const dots = computed(() =>
  sung.flatMap((p) => {
    if (p.pitch === null || !notes.value.length) {
      return [];
    }
    const near = notes.value.reduce((a, b) => (Math.abs(b.time - p.time) < Math.abs(a.time - p.time) ? b : a));
    return [{ time: p.time, pitch: p.pitch + 12 * Math.round((near.pitch - p.pitch) / 12) }];
  }),
);

/** The lines of the words, each with its syllables. */
const lines = computed(() =>
  lyrics.reduce<TimedLyric[][]>((all, l) => (l.line || !all.length ? [...all, [l]] : (all.at(-1)!.push(l), all)), []),
);
/** The line being sung: the last one begun – shown half a second early –, else the first. */
const current = computed(() => Math.max(0, lines.value.filter((line) => line[0]!.time <= now + 500).length - 1));
</script>

<template>
  <div>
    <div
      class="rounded-box bg-base-200 border-base-300 relative h-56 w-full overflow-hidden border"
      role="img"
      :aria-label="t('play-along.page.melody')"
      data-testid="melody-lane"
    >
      <div class="absolute inset-y-0" :style="{ left: `${LINE_PX}px`, transform: `translateX(${-now * PX_PER_MS}px)` }">
        <div v-memo="[notes, outcomes.size, range]">
          <div
            v-for="note in notes"
            :key="note.id"
            class="absolute h-3 -translate-y-1/2 rounded-full"
            :class="look(note.id)"
            :style="{ left: `${note.time * PX_PER_MS}px`, width: `${Math.max(6, note.duration * PX_PER_MS)}px`, top: top(note.pitch) }"
            :data-target="note.id"
            data-testid="melody-note"
          />
        </div>
        <div
          v-for="dot in dots"
          :key="dot.time"
          class="bg-accent absolute size-1.5 -translate-1/2 rounded-full"
          :style="{ left: `${dot.time * PX_PER_MS}px`, top: top(dot.pitch) }"
          data-testid="melody-dot"
        />
      </div>
      <div class="bg-primary absolute inset-y-0 w-1" :style="{ left: `${LINE_PX}px` }" />
    </div>
    <div v-if="lines.length" class="mt-2 min-h-16 text-center" data-testid="melody-lyrics">
      <p class="text-xl">
        <span
          v-for="syllable in lines[current]"
          :key="syllable.time"
          class="whitespace-pre"
          :class="syllable.time <= now ? 'text-primary font-semibold' : ''"
          >{{ syllable.text }}</span
        >
      </p>
      <p class="opacity-60">{{ lines[current + 1]?.map((s) => s.text).join('') }}</p>
    </div>
  </div>
</template>
