<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type Timeline } from '@/plugin-api';
import { TwButton } from '@/shared/ui';

/** The chords of the song in a row under its parts: a tap puts the playhead where one begins. */
const { chords, zoom, timeline, end, position, locked } = defineProps<{
  chords: readonly { readonly tick: number; readonly chord: string }[];
  zoom: number;
  timeline: Timeline;
  /** How far the row goes, and where the song is (seconds). */
  end: number;
  position: number;
  locked: boolean;
}>();
const emit = defineEmits<{ go: [tick: number]; remove: [tick: number] }>();
const { t } = useI18n();

const boxes = computed(() =>
  chords.flatMap(({ tick, chord }, i) => {
    const from = timeline.ms(tick) / 1000;
    const next = chords[i + 1];
    const to = next ? timeline.ms(next.tick) / 1000 : Math.max(end, from);
    return chord ? [{ tick, chord, now: position >= from - 0.001 && position < to - 0.001, from, to, bar: timeline.bar(tick) + 1 }] : [];
  }),
);
function key(event: KeyboardEvent, tick: number): void {
  if ((event.key === 'Delete' || event.key === 'Backspace') && !locked) {
    event.preventDefault();
    emit('remove', tick);
  }
}
</script>

<template>
  <div class="relative border-b border-base-300" data-testid="studio-chords">
    <span v-if="!boxes.length" class="absolute inset-y-0 start-2 text-xs leading-7 opacity-50">{{ t('studio.chords.empty') }}</span>
    <TwButton
      v-for="box in boxes"
      :key="box.tick"
      variant="bare"
      class="absolute inset-y-0.5 cursor-pointer overflow-hidden rounded-md border border-primary/60 px-1.5 text-start text-xs font-semibold"
      :class="box.now ? 'bg-primary/50' : 'bg-primary/20'"
      :style="{ left: `${box.from * zoom}px`, width: `${Math.max(2, (box.to - box.from) * zoom - 1)}px` }"
      :aria-label="t('studio.chords.at', { chord: showNote(box.chord), bar: box.bar })"
      :aria-current="box.now"
      aria-keyshortcuts="Delete"
      :disabled="locked"
      data-testid="studio-chord"
      @click="emit('go', box.tick)"
      @keydown="key($event, box.tick)"
      >{{ showNote(box.chord) }}</TwButton
    >
  </div>
</template>
