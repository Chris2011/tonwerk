<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import type { Studio } from './studio';

/** Pro mode: what can be done with the bars of the loop over every track – remove, open empty bars, move, copy. */
const { studio } = defineProps<{ studio: Studio }>();
const { t } = useI18n();

const bars = computed(() => {
  const loop = studio.loop.value;
  const timeline = studio.timeline.value;
  return loop && { start: timeline.bar(loop.startTick), end: timeline.bar(loop.endTick - 1) + 1 };
});
/** The bar the playhead is in. */
const here = computed(() => studio.timeline.value.bar(studio.timeline.value.tick(studio.position.value * 1000)));
const busy = computed(() => studio.state.value !== 'idle');

/** Runs a time edit; the loop then lies over the bars it moved to, or goes when they are gone. */
async function edit(id: string, params: object, loopAt?: number): Promise<void> {
  const { start, end } = bars.value!;
  try {
    await studio.execute(id, params);
  } catch (error) {
    studio.tell(error);
    return;
  }
  const timeline = studio.timeline.value;
  studio.setLoop(
    loopAt === undefined ? undefined : { startTick: timeline.barStart(loopAt), endTick: timeline.barStart(loopAt + end - start) },
  );
}
const remove = () => edit('time.remove', { startBar: bars.value!.start, endBar: bars.value!.end });
const insert = () => {
  const { start, end } = bars.value!;
  return edit('time.insert', { atBar: start, bars: end - start }, end);
};
const move = (copy: boolean) => {
  const { start, end } = bars.value!;
  const at = !copy && here.value >= end ? here.value - (end - start) : here.value;
  return edit('time.move', { startBar: start, endBar: end, toBar: here.value, copy }, copy ? start : at);
};
const inside = computed(() => !!bars.value && here.value > bars.value.start && here.value < bars.value.end);
</script>

<template>
  <div v-if="studio.pro.value && bars" class="flex flex-wrap items-center gap-2 text-sm" data-testid="studio-range-tools">
    <span class="font-semibold">🔁 {{ t('studio.range.bars', { from: bars.start + 1, to: bars.end }, bars.end - bars.start) }}</span>
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-range-remove" @click="remove">{{
      t('studio.range.remove')
    }}</TwButton>
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-range-insert" @click="insert">{{
      t('studio.range.insert')
    }}</TwButton>
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-range-copy" @click="move(true)">{{
      t('studio.range.copy')
    }}</TwButton>
    <TwButton size="sm" variant="outline" :disabled="busy || inside" data-testid="studio-range-move" @click="move(false)">{{
      t('studio.range.move')
    }}</TwButton>
    <span class="opacity-70">{{ t('studio.range.hint', { bar: here + 1 }) }}</span>
  </div>
</template>
