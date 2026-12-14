<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwIconButton, TwToggle } from '@/shared/ui';
import type { Studio } from './studio';

/**
 * The tempo through the song. Simple mode: from the bar of the playhead, a little slower or faster. Pro mode: every
 * change, each one jumping or gliding to the next, a beat a minute slower or faster.
 */
const { studio } = defineProps<{ studio: Studio }>();
const { t } = useI18n();

const STEP = 5;
const timeline = computed(() => studio.timeline.value);
const tempos = computed(() => [...studio.project.value.tempoMap].sort((a, b) => a.tick - b.tick));
/** The bar of the playhead, and the tempo there. */
const here = computed(() => {
  const bar = timeline.value.bar(timeline.value.tick(studio.position.value * 1000));
  const tick = timeline.value.barStart(bar);
  return { bar, tick, bpm: Math.round(tempos.value.filter((x) => x.tick <= tick).at(-1)?.bpm ?? 120) };
});
const idle = computed(() => studio.state.value === 'idle');
const run = (id: string, params?: unknown) => studio.execute(id, params).catch(studio.tell);
// a moment after the last change the recordings follow it: stretched once, not at every click
const following = shallowRef(false);
const follow = useDebounceFn(async () => {
  if (!studio.project.value.followFrom) {
    return;
  }
  following.value = true;
  await run('audio.followTempo');
  following.value = false;
}, 700);
const change = async (id: string, params: unknown) => {
  await run(id, params);
  void follow();
};
const set = (tick: number, bpm: number, ramp?: boolean) => change('tempo.set', { tick, bpm: Math.min(400, Math.max(20, bpm)), ramp });
const barOf = (tick: number) => timeline.value.bar(tick) + 1;
</script>

<template>
  <div v-if="studio.project.value.tracks.length" class="space-y-2 text-sm" data-testid="studio-tempo-panel">
    <div class="flex flex-wrap items-center justify-center gap-2">
      <span>{{ t('studio.tempo.from', { bar: here.bar + 1 }) }}</span>
      <TwIconButton
        size="sm"
        :disabled="!idle"
        :label="t('studio.song.slower')"
        data-testid="studio-tempo-down"
        @click="set(here.tick, here.bpm - STEP)"
        >−</TwIconButton
      >
      <span class="tabular-nums" data-testid="studio-tempo-here">{{ t('studio.song.bpm', { bpm: here.bpm }) }}</span>
      <TwIconButton
        size="sm"
        :disabled="!idle"
        :label="t('studio.song.faster')"
        data-testid="studio-tempo-up"
        @click="set(here.tick, here.bpm + STEP)"
        >+</TwIconButton
      >
    </div>
    <p v-if="following" class="text-center opacity-70" role="status" data-testid="studio-tempo-following">
      {{ t('studio.tempo.following') }}
    </p>
    <ul v-if="studio.pro.value && tempos.length > 1" class="mx-auto max-w-md space-y-1" data-testid="studio-tempo-list">
      <li v-for="(tempo, i) in tempos" :key="tempo.tick" class="flex flex-wrap items-center gap-2">
        <span class="w-16 whitespace-nowrap">{{ t('studio.tempo.bar', { bar: barOf(tempo.tick) }) }}</span>
        <TwIconButton
          size="xs"
          :disabled="!idle"
          :label="t('studio.tempo.slower')"
          data-testid="studio-tempo-event-down"
          @click="set(tempo.tick, Math.round(tempo.bpm) - 1)"
          >−</TwIconButton
        >
        <span class="w-20 text-center whitespace-nowrap tabular-nums" data-testid="studio-tempo-event">{{
          t('studio.tempo.bpm', { bpm: Math.round(tempo.bpm) })
        }}</span>
        <TwIconButton
          size="xs"
          :disabled="!idle"
          :label="t('studio.tempo.faster')"
          data-testid="studio-tempo-event-up"
          @click="set(tempo.tick, Math.round(tempo.bpm) + 1)"
          >+</TwIconButton
        >
        <TwToggle
          v-if="i < tempos.length - 1"
          :model-value="!!tempo.ramp"
          :disabled="!idle"
          :label="t('studio.tempo.glide')"
          data-testid="studio-tempo-ramp"
          @update:model-value="set(tempo.tick, tempo.bpm, $event)"
        />
        <TwButton
          v-if="i > 0"
          size="xs"
          variant="ghost"
          :disabled="!idle"
          data-testid="studio-tempo-remove"
          @click="change('tempo.remove', { tick: tempo.tick })"
          >{{ t('studio.tempo.remove') }}</TwButton
        >
      </li>
    </ul>
  </div>
</template>
