<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard, TwIconButton, TwProgress, TwRange } from '@/shared/ui';
import type { Studio } from './studio';

/** The red button, play and stop, and where the song is. */
/** `bare`: nothing to play yet – only the red button. */
const { studio, bare = false } = defineProps<{ studio: Studio; bare?: boolean }>();
const emit = defineEmits<{ record: [] }>();
const { t } = useI18n();

const state = computed(() => studio.state.value);
const recording = computed(() => state.value === 'counting' || state.value === 'recording');
const busy = computed(() => state.value === 'starting' || state.value === 'saving');
const empty = computed(() => studio.length.value === 0);
const time = computed(() => {
  const s = studio.position.value;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
});
const place = computed({ get: () => Math.min(studio.position.value, studio.length.value), set: (v: number) => studio.seek(v) });
const play = () => studio.play().catch(studio.tell);
/** On: four bars from the bar the song is in; off: no loop. */
function toggleLoop(): void {
  if (studio.loop.value) {
    studio.setLoop(undefined);
    return;
  }
  const timeline = studio.timeline.value;
  const bar = timeline.bar(timeline.tick(studio.position.value * 1000));
  studio.setLoop({ startTick: timeline.barStart(bar), endTick: timeline.barStart(bar + 4) });
}
</script>

<template>
  <TwCard class="text-center" data-testid="studio-transport">
    <p class="font-display text-5xl font-semibold tabular-nums" data-testid="studio-time">{{ time }}</p>
    <p class="min-h-6 text-sm opacity-70" role="status" data-testid="studio-state">{{ t(`studio.state.${state}`) }}</p>
    <TwProgress v-if="recording" :value="studio.level.value" :max="1" :label="t('studio.song.level')" />
    <TwRange
      v-else-if="!bare"
      v-model="place"
      :min="0"
      :max="Math.max(0.1, studio.length.value)"
      :step="0.1"
      :label="t('studio.song.position')"
      :disabled="empty || busy"
    />
    <div class="mt-4 flex flex-wrap items-center justify-center gap-3">
      <TwIconButton
        v-if="!bare"
        :label="t('studio.song.toStart')"
        :disabled="recording || busy"
        data-testid="studio-start"
        @click="studio.seek(0)"
        >⏮</TwIconButton
      >
      <TwButton v-if="recording || state === 'playing'" size="lg" data-testid="studio-stop" @click="studio.stop()"
        >■ {{ t('studio.song.stop') }}</TwButton
      >
      <template v-else>
        <TwButton size="lg" variant="error" :disabled="busy" data-testid="studio-record" @click="emit('record')"
          >● {{ t(studio.armedKind() === 'instrument' ? 'studio.song.recordNotes' : 'studio.song.record') }}</TwButton
        >
        <TwButton v-if="!bare" size="lg" :disabled="empty || busy" data-testid="studio-play" @click="play"
          >▶ {{ t('studio.song.play') }}</TwButton
        >
        <TwButton
          v-if="!bare"
          size="lg"
          :variant="studio.loop.value ? 'primary' : 'outline'"
          :aria-pressed="!!studio.loop.value"
          :title="t('studio.loop.hint')"
          :disabled="busy"
          data-testid="studio-loop"
          @click="toggleLoop"
          >🔁 {{ t('studio.loop.name') }}</TwButton
        >
      </template>
    </div>
  </TwCard>
</template>
