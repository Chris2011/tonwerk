<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard, TwInput, TwToggle } from '@/shared/ui';

/** Keeps the open song, or one of its tracks, as a template. */
const { project, busy } = defineProps<{ project: ReturnType<PluginContext['project']['get']>; busy: boolean }>();
const emit = defineEmits<{ song: [params: { name: string; recordings: boolean }]; track: [id: string] }>();
const { t } = useI18n();

const name = shallowRef('');
const recordings = shallowRef(false);
const tracks = computed(() => project.tracks.filter((track) => track.kind === 'audio' || track.kind === 'instrument'));
</script>

<template>
  <section class="space-y-3" data-testid="templates-keep">
    <h2 class="text-lg font-semibold">{{ t('templates.keep.title') }}</h2>
    <p v-if="!project.tracks.length" class="opacity-70">{{ t('templates.keep.empty') }}</p>
    <template v-else>
      <TwCard>
        <form class="flex flex-wrap items-center gap-3" @submit.prevent="emit('song', { name, recordings })">
          <TwInput
            v-model="name"
            class="max-w-xs"
            :placeholder="project.title"
            :aria-label="t('templates.own.name')"
            data-testid="template-name"
          />
          <TwToggle v-model="recordings" :label="t('templates.keep.recordings')" data-testid="template-recordings" />
          <TwButton type="submit" variant="primary" :disabled="busy" data-testid="template-keep-song">{{
            t('templates.keep.song')
          }}</TwButton>
        </form>
      </TwCard>
      <template v-if="tracks.length">
        <p class="text-sm opacity-70">{{ t('templates.keep.tracksHint') }}</p>
        <ul class="flex flex-wrap gap-2">
          <li v-for="track in tracks" :key="track.id">
            <TwButton
              size="sm"
              variant="outline"
              :disabled="busy"
              :aria-label="t('templates.keep.track', { name: track.name })"
              data-testid="template-keep-track"
              @click="emit('track', track.id)"
              >＋ {{ track.name }}</TwButton
            >
          </li>
        </ul>
      </template>
    </template>
  </section>
</template>
