<script setup lang="ts">
import { usePointerSwipe } from '@vueuse/core';
import { computed, useTemplateRef } from 'vue';
import { FRAMES_PER_PEAK } from '@/plugin-api';
import { TwWaveform } from '@/shared/ui';

interface Box {
  left: number;
  width: number;
}
/** A take's waveform along the time; a swipe over it picks a part (as fractions of the lane, 0 to 1). */
const { clips, parts } = defineProps<{
  clips: { id: string; box: Box; peaks?: Int16Array; offset: number; length: number }[];
  /** What of this take plays in the comp. */
  parts: Box[];
}>();
const emit = defineEmits<{ pick: [from: number, to: number] }>();

const lane = useTemplateRef('lane');
const fraction = (x: number) => {
  const rect = lane.value!.getBoundingClientRect();
  return Math.min(1, Math.max(0, (x - rect.left) / rect.width));
};
const { isSwiping, posStart, posEnd } = usePointerSwipe(lane, {
  threshold: 4,
  disableTextSelect: true,
  onSwipeEnd: () => emit('pick', ...picked.value),
});
const picked = computed<[number, number]>(() => {
  const [a, b] = [fraction(posStart.x), fraction(posEnd.x)];
  return [Math.min(a, b), Math.max(a, b)];
});
const style = ({ left, width }: Box) => ({ left: `${left * 100}%`, width: `${width * 100}%` });
</script>

<template>
  <div
    ref="lane"
    class="relative h-14 cursor-crosshair overflow-hidden rounded-md bg-base-200 text-primary"
    aria-hidden="true"
    data-testid="take-lane"
  >
    <div v-for="part in parts" :key="part.left" class="absolute inset-y-0 bg-primary/20" :style="style(part)" data-testid="take-part" />
    <div v-for="clip in clips" :key="clip.id" class="absolute inset-y-1" :style="style(clip.box)">
      <TwWaveform v-if="clip.peaks" :peaks="clip.peaks" :offset="clip.offset" :length="clip.length" :frames-per-peak="FRAMES_PER_PEAK" />
    </div>
    <div
      v-if="isSwiping"
      class="absolute inset-y-0 border-x-2 border-primary bg-primary/30"
      :style="style({ left: picked[0], width: picked[1] - picked[0] })"
    />
  </div>
</template>
