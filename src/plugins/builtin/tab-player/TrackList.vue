<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwBadge, TwButton, TwRange } from '@/shared/ui';
import type { TrackState } from './trackMixer';

/** The song's tracks: name, instrument, and per track hide, mute, solo and volume. Changes go out as `change`. */
export interface TrackRow {
  name: string;
  /** Instrument family, as the library names it (`guitar`, `drums` …). */
  family: string;
  state: TrackState;
}
const { tracks } = defineProps<{ tracks: readonly TrackRow[] }>();
const emit = defineEmits<{ change: [index: number, change: Partial<TrackState>] }>();
const { t } = useI18n();

/** Each switch: its icon when on and off, its label, and the state field it flips. */
const SWITCHES = [
  { field: 'hidden', on: '🙈', off: '👁', label: 'tab-player.tracks.hide' },
  { field: 'muted', on: '🔇', off: '🔈', label: 'tab-player.tracks.mute' },
  { field: 'solo', on: 'S', off: 'S', label: 'tab-player.tracks.solo' },
] as const;
const VARIANTS = { true: 'primary', false: 'ghost' } as const;
</script>

<template>
  <ul class="space-y-2" data-testid="track-list" :aria-label="t('tab-player.tracks.label')">
    <li v-for="(track, index) in tracks" :key="index" class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <div class="flex min-w-0 grow basis-40 items-center gap-2">
        <span class="truncate font-semibold">{{ track.name }}</span>
        <TwBadge>{{ t(`library.instruments.${track.family}`) }}</TwBadge>
      </div>
      <div class="flex items-center gap-1">
        <TwButton
          v-for="toggle in SWITCHES"
          :key="toggle.field"
          size="sm"
          square
          :variant="VARIANTS[`${track.state[toggle.field]}`]"
          :aria-pressed="track.state[toggle.field]"
          :aria-label="t(toggle.label, { name: track.name })"
          :title="t(toggle.label, { name: track.name })"
          :data-testid="`track-${toggle.field}`"
          @click="emit('change', index, { [toggle.field]: !track.state[toggle.field] })"
        >
          <span aria-hidden="true">{{ track.state[toggle.field] ? toggle.on : toggle.off }}</span>
        </TwButton>
      </div>
      <div class="w-32">
        <TwRange
          :model-value="Math.round(track.state.volume * 100)"
          :min="0"
          :max="100"
          :label="t('tab-player.tracks.volume', { name: track.name })"
          @update:model-value="(v: number) => emit('change', index, { volume: v / 100 })"
        />
      </div>
    </li>
  </ul>
</template>
