<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

/** The head of a track, left of its clips: its name, mute, delete. */
const { name, mute, locked, arm, armed, lines, takes } = defineProps<{
  name: string;
  mute: boolean;
  locked: boolean;
  /** How the track is played: on the keys (instrument) or the microphone (audio); nothing for the others. */
  arm?: 'keys' | 'mic';
  armed?: boolean;
  /** Its line of automation is shown. */
  lines?: boolean;
  /** How many takes it has (none: no button). */
  takes?: number;
}>();
const emit = defineEmits<{ mute: []; remove: []; arm: []; lines: []; takes: [] }>();
const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col justify-center gap-1 px-2">
    <span class="truncate text-sm font-semibold" :class="{ 'opacity-50': mute }" :title="name">{{ name }}</span>
    <div class="flex gap-1">
      <TwButton
        size="xs"
        :variant="mute ? 'primary' : 'outline'"
        :aria-label="t('studio.tracks.muteTrack', { name })"
        :aria-pressed="mute"
        :disabled="locked"
        data-testid="studio-mute"
        @click="emit('mute')"
        >{{ t('studio.tracks.mute') }}</TwButton
      >
      <TwButton
        v-if="arm"
        size="xs"
        :variant="armed ? 'primary' : 'outline'"
        square
        :aria-label="t(arm === 'keys' ? 'studio.tracks.playTrack' : 'studio.tracks.recordInto', { name })"
        :title="t(arm === 'keys' ? 'studio.tracks.playTrack' : 'studio.tracks.recordInto', { name })"
        :aria-pressed="armed"
        :disabled="locked"
        :data-testid="arm === 'keys' ? 'studio-arm' : 'studio-arm-mic'"
        @click="emit('arm')"
        >{{ arm === 'keys' ? '🎹' : '🎙' }}</TwButton
      >
      <TwButton
        size="xs"
        :variant="lines ? 'primary' : 'ghost'"
        square
        :aria-label="t('studio.automation.show', { name })"
        :title="t('studio.automation.show', { name })"
        :aria-pressed="!!lines"
        data-testid="studio-lines"
        @click="emit('lines')"
        >〰</TwButton
      >
      <TwButton
        v-if="takes"
        size="xs"
        variant="outline"
        :aria-label="t('studio.takes.open', { name, n: takes })"
        :title="t('studio.takes.open', { name, n: takes })"
        :disabled="locked"
        data-testid="studio-takes"
        @click="emit('takes')"
        >{{ takes }}×</TwButton
      >
      <TwButton
        size="xs"
        variant="ghost"
        square
        :aria-label="t('studio.tracks.deleteTrack', { name })"
        :title="t('studio.tracks.deleteTrack', { name })"
        :disabled="locked"
        data-testid="studio-track-delete"
        @click="emit('remove')"
        >✕</TwButton
      >
    </div>
  </div>
</template>
