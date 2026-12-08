<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwSelect } from '@/shared/ui';
import type { createAdapters } from './adapters';

/** A player of the run: the track they play, the adapter they play it with, and – in the band mode – its source. */
export interface Player {
  trackId: string;
  adapterId: string;
  /** A microphone channel or a MIDI device (empty: all of them). */
  source: string;
}

/**
 * Who plays what: a player's track and input. In the band mode each player also picks the source – the microphone's
 * channel (two microphones on an interface, a duet) or the MIDI device (keys and e-drums apart) – and can leave.
 */
const { tracks, adapters, index, band, midiDevices } = defineProps<{
  tracks: { value: string; label: string; lane: string }[];
  adapters: ReturnType<typeof createAdapters>;
  /** 0 for the first player; the others get their number in test ids. */
  index: number;
  band: boolean;
  midiDevices: readonly { id: string; name: string }[];
}>();
const player = defineModel<Player>({ required: true });
const emit = defineEmits<{ remove: [] }>();
const { t } = useI18n();

const testId = (name: string) => (index ? `play-along-${name}-${index}` : `play-along-${name}`);
const lane = computed(() => tracks.find((tr) => tr.value === player.value.trackId)?.lane ?? '');
const inputs = computed(() => adapters.forLane(lane.value).map((a) => ({ value: a.id, label: t(a.title) })));
// the input goes with the track: another lane may not have it
watch(
  inputs,
  (all) => {
    if (!all.some((a) => a.value === player.value.adapterId)) {
      player.value = { ...player.value, adapterId: all[0]?.value ?? '', source: '' };
    }
  },
  { immediate: true },
);
const kind = computed(() => adapters.list.find((a) => a.id === player.value.adapterId)?.input);
/**
 * Where the input listens: all of it, or one microphone channel / one MIDI device.
 * shortcut: two channels offered – browsers give at most two on many systems; list more once the device says how many.
 */
const sources = computed(() => [
  { value: '', label: t('play-along.band.all') },
  ...(kind.value === 'microphone'
    ? [0, 1].map((channel) => ({ value: String(channel), label: t('play-along.band.channel', { n: channel + 1 }) }))
    : midiDevices.map((device) => ({ value: device.id, label: device.name }))),
]);
const set = (change: Partial<Player>) => (player.value = { ...player.value, ...change });
</script>

<template>
  <div class="flex flex-wrap items-end gap-3" :data-testid="testId('player')">
    <TwSelect
      :model-value="player.trackId"
      :options="tracks"
      :label="band ? t('play-along.band.track', { n: index + 1 }) : t('play-along.page.track')"
      :data-testid="testId('track')"
      @update:model-value="set({ trackId: $event })"
    />
    <TwSelect
      :model-value="player.adapterId"
      :options="inputs"
      :label="t('play-along.page.input')"
      :data-testid="testId('input')"
      @update:model-value="set({ adapterId: $event, source: '' })"
    />
    <TwSelect
      v-if="band && kind"
      :model-value="player.source"
      :options="sources"
      :label="t('play-along.band.source')"
      :data-testid="testId('source')"
      @update:model-value="set({ source: $event })"
    />
    <TwButton v-if="index" size="sm" variant="ghost" :data-testid="testId('remove')" @click="emit('remove')">
      {{ t('play-along.band.remove') }}
    </TwButton>
  </div>
</template>
