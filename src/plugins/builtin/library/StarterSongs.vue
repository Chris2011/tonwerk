<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwCard } from '@/shared/ui';
import type { StarterSong } from './starterSongs';

/** Songs to begin with, one tap each: into the library and open. */
const { songs, busy } = defineProps<{ songs: readonly StarterSong[]; /** One is being opened. */ busy: boolean }>();
const emit = defineEmits<{ play: [song: StarterSong] }>();
const { t } = useI18n();
</script>

<template>
  <section data-testid="library-starters">
    <h2 class="mb-3 font-display text-xl font-semibold">{{ t('library.starters.title') }}</h2>
    <ul class="grid gap-3 sm:grid-cols-2">
      <TwCard v-for="song in songs" :key="song.id" as="li">
        <div class="flex items-center gap-3">
          <span class="text-3xl" aria-hidden="true">{{ song.icon }}</span>
          <div class="min-w-0 grow">
            <h3 class="font-display text-lg font-semibold">{{ t(`library.starters.${song.id}.title`) }}</h3>
            <p class="text-sm opacity-70">{{ t(`library.starters.${song.id}.text`) }}</p>
          </div>
          <TwButton
            variant="primary"
            :disabled="busy"
            :aria-label="t('library.starters.playSong', { title: t(`library.starters.${song.id}.title`) })"
            :data-testid="`starter-${song.id}`"
            @click="emit('play', song)"
          >
            {{ t('library.starters.play') }}
          </TwButton>
        </div>
      </TwCard>
    </ul>
  </section>
</template>
