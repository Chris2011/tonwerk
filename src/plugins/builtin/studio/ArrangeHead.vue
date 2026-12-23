<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

/** The head of a track, left of its clips. On touch screens it has room for three buttons: the others are behind "⋯" (TrackMore). */
const { name, mute, locked, arm, armed, lines, takes, folded, inside, placing, frozen } = defineProps<{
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
  /** A folder only: whether its tracks are shown as one row. */
  folded?: boolean | undefined;
  /** It lies in a folder. */
  inside?: boolean;
  /** Played as audio made beforehand; undefined: no button. */
  frozen?: boolean | undefined;
  /** Where it lies is being chosen, on touch screens with the rest of its tools. */
  placing?: boolean;
}>();
const emit = defineEmits<{ mute: []; remove: []; arm: []; lines: []; takes: []; fold: []; place: []; freeze: [] }>();
const { t } = useI18n();
</script>

<template>
  <div class="flex flex-col justify-center gap-1 px-2 pointer-coarse:px-1" :class="{ 'border-s-4 border-s-primary': inside }">
    <div class="flex items-center gap-1">
      <span class="min-w-0 flex-1 truncate text-sm font-semibold" :class="{ 'opacity-50': mute }" :title="name">{{ name }}</span>
      <TwButton
        v-if="frozen !== undefined"
        size="xs"
        class="pointer-coarse:hidden"
        :variant="frozen ? 'primary' : 'ghost'"
        square
        :aria-label="t('studio.tracks.freeze', { name })"
        :title="t('studio.tracks.freezeHint')"
        :aria-pressed="frozen"
        :disabled="locked"
        data-testid="studio-freeze"
        @click="emit('freeze')"
        >❄</TwButton
      >
      <TwButton
        size="xs"
        class="pointer-coarse:hidden"
        :variant="placing ? 'primary' : 'ghost'"
        square
        :aria-label="t('studio.folder.place', { name })"
        :title="t('studio.folder.place', { name })"
        :aria-pressed="!!placing"
        :disabled="locked"
        data-testid="studio-place"
        @click="emit('place')"
        >📁</TwButton
      >
    </div>
    <div class="flex gap-1">
      <TwButton
        v-if="folded !== undefined"
        size="xs"
        variant="ghost"
        square
        :aria-label="t('studio.folder.tracks', { name })"
        :title="t(folded ? 'studio.folder.unfold' : 'studio.folder.fold')"
        :aria-expanded="!folded"
        data-testid="studio-fold"
        @click="emit('fold')"
        >{{ folded ? '▸' : '▾' }}</TwButton
      >
      <TwButton
        size="xs"
        class="pointer-coarse:px-1"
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
        class="pointer-coarse:hidden"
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
        class="pointer-coarse:hidden"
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
        class="pointer-coarse:hidden"
        variant="ghost"
        square
        :aria-label="t('studio.tracks.deleteTrack', { name })"
        :title="t('studio.tracks.deleteTrack', { name })"
        :disabled="locked"
        data-testid="studio-track-delete"
        @click="emit('remove')"
        >✕</TwButton
      >
      <TwButton
        size="xs"
        class="hidden pointer-coarse:inline-flex"
        :variant="placing ? 'primary' : 'ghost'"
        square
        :aria-label="t('studio.tracks.more', { name })"
        :aria-expanded="!!placing"
        :disabled="locked"
        data-testid="studio-more"
        @click="emit('place')"
        >⋯</TwButton
      >
    </div>
  </div>
</template>
