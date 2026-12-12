<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwAlert, TwButton, TwCard, TwToggle } from '@/shared/ui';
import type { Studio } from './studio';

/** The armed audio track: the next recording goes in; hear yourself through its effects. */
const { studio } = defineProps<{ studio: Studio }>();
const { t } = useI18n();

const track = computed(() => studio.project.value.tracks.find((tr) => tr.id === studio.armed.value && tr.kind === 'audio'));
const hear = computed({ get: () => studio.monitoring.value, set: (on: boolean) => void studio.setMonitor(on).catch(studio.tell) });
</script>

<template>
  <TwCard v-if="track" data-testid="studio-mic">
    <div class="flex flex-wrap items-center gap-3">
      <span class="font-semibold">🎙 {{ t('studio.mic.into', { name: track.name }) }}</span>
      <TwToggle v-model="hear" :label="t('studio.mic.hear')" data-testid="studio-monitor" />
      <TwButton size="sm" variant="ghost" class="ms-auto" data-testid="studio-mic-close" @click="studio.armed.value = undefined">{{
        t('studio.keys.close')
      }}</TwButton>
    </div>
    <TwAlert v-if="hear" icon="🎧">{{ t('studio.mic.headphones') }}</TwAlert>
  </TwCard>
</template>
