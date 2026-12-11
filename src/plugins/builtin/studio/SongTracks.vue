<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard } from '@/shared/ui';

/** The tracks of the song: mute one, delete one. */
const { tracks, locked } = defineProps<{
  tracks: readonly { readonly id: string; readonly name: string; readonly mute: boolean }[];
  /** While recording nothing may change. */
  locked: boolean;
}>();
const emit = defineEmits<{ mute: [id: string, mute: boolean]; remove: [id: string] }>();
const { t } = useI18n();
</script>

<template>
  <ul v-if="tracks.length" class="space-y-3" data-testid="studio-tracks">
    <TwCard v-for="track in tracks" :key="track.id" as="li" data-testid="studio-track">
      <div class="flex flex-wrap items-center gap-2">
        <span class="min-w-0 flex-1 truncate font-semibold" :class="{ 'opacity-50': track.mute }">{{ track.name }}</span>
        <TwButton
          size="sm"
          :variant="track.mute ? 'primary' : 'outline'"
          :aria-pressed="track.mute"
          :disabled="locked"
          data-testid="studio-mute"
          @click="emit('mute', track.id, !track.mute)"
          >{{ t('studio.tracks.mute') }}</TwButton
        >
        <TwButton size="sm" variant="ghost" :disabled="locked" data-testid="studio-track-delete" @click="emit('remove', track.id)">{{
          t('studio.tracks.delete')
        }}</TwButton>
      </div>
    </TwCard>
  </ul>
  <p v-else class="text-center opacity-70">{{ t('studio.tracks.empty') }}</p>
</template>
