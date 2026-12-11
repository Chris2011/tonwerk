<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppError } from '@/plugin-api';
import { TwAlert, TwButton, TwInput } from '@/shared/ui';
import SongSettings from './SongSettings.vue';
import SongTracks from './SongTracks.vue';
import SongTransportBar from './SongTransportBar.vue';
import type { Studio } from './studio';

/** The open song: the red button, play and stop, its tracks. */
const { studio } = defineProps<{ studio: Studio }>();
const { t } = useI18n();

const project = computed(() => studio.project.value);
const run = (id: string, params?: unknown) => studio.execute(id, params).catch(studio.tell);
const undo = () =>
  studio
    .execute('edit.undo')
    .catch((error) => (error instanceof AppError && error.code === 'command.disabled' ? undefined : studio.tell(error)));

function rename(event: Event): void {
  const field = event.target as HTMLInputElement;
  const title = field.value.trim();
  if (title && title !== project.value.title) {
    void run('project.rename', { title });
  } else {
    field.value = project.value.title;
  }
}

// nothing here to stop it with any more; a recording is kept
onBeforeUnmount(studio.stop);
</script>

<template>
  <section class="space-y-6 pb-20" data-testid="studio-song">
    <div class="flex flex-wrap items-center gap-3">
      <TwButton variant="ghost" size="sm" to="/studio">← {{ t('studio.song.back') }}</TwButton>
      <h1 class="sr-only">{{ project.title }}</h1>
      <TwInput
        :model-value="project.title"
        class="font-display order-last text-xl font-semibold sm:order-none sm:max-w-md sm:flex-1"
        :aria-label="t('studio.song.title')"
        data-testid="studio-title"
        @change="rename"
      />
      <TwButton variant="ghost" size="sm" data-testid="studio-undo" @click="undo">↶ {{ t('studio.song.undo') }}</TwButton>
    </div>

    <SongTransportBar :studio="studio" @record="run('studio.record')" />
    <TwAlert v-if="project.tracks.length && studio.state.value === 'idle'" icon="🎧">{{ t('studio.song.headphones') }}</TwAlert>
    <SongSettings :studio="studio" @tempo="run('project.setTempo', { bpm: $event })" />
    <SongTracks
      :tracks="project.tracks"
      :locked="studio.state.value !== 'idle' && studio.state.value !== 'playing'"
      @mute="(id, mute) => run('track.set', { id, mute })"
      @remove="run('track.remove', { id: $event })"
    />
  </section>
</template>
