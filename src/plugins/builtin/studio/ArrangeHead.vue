<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

/** The head of a track, left of its clips: its name, mute, delete. */
const { name, mute, locked, keys } = defineProps<{
  name: string;
  mute: boolean;
  locked: boolean;
  /** An instrument track: whether the keys play it (undefined for other tracks). */
  keys?: boolean;
}>();
const emit = defineEmits<{ mute: []; remove: []; keys: [] }>();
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
        v-if="keys !== undefined"
        size="xs"
        :variant="keys ? 'primary' : 'outline'"
        square
        :aria-label="t('studio.tracks.playTrack', { name })"
        :title="t('studio.tracks.playTrack', { name })"
        :aria-pressed="keys"
        :disabled="locked"
        data-testid="studio-arm"
        @click="emit('keys')"
        >🎹</TwButton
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
