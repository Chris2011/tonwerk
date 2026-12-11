<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwIconButton, TwToggle } from '@/shared/ui';
import type { Studio } from './studio';

/** How the next recording begins: tempo, count-in, click. */
const { studio } = defineProps<{ studio: Studio }>();
const emit = defineEmits<{ tempo: [bpm: number] }>();
const { t } = useI18n();

const STEP = 5;
const bpm = computed(() => Math.round(studio.project.value.tempoMap[0]?.bpm ?? 120));
/** Recordings do not follow another tempo: it is set before the first. */
const fixed = computed(() => studio.project.value.tracks.length > 0);
const idle = computed(() => studio.state.value === 'idle');
const go = (by: number) => emit('tempo', Math.min(250, Math.max(30, bpm.value + by)));
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-x-6 gap-y-3" data-testid="studio-settings">
    <div class="flex items-center gap-2">
      <TwIconButton v-if="!fixed" size="sm" :disabled="!idle" :label="t('studio.song.slower')" @click="go(-STEP)">−</TwIconButton>
      <span class="tabular-nums" data-testid="studio-bpm">{{ t('studio.song.bpm', { bpm }) }}</span>
      <TwIconButton v-if="!fixed" size="sm" :disabled="!idle" :label="t('studio.song.faster')" @click="go(STEP)">+</TwIconButton>
    </div>
    <TwToggle v-model="studio.countIn.value" :disabled="!idle" :label="t('studio.song.countIn')" data-testid="studio-count-in" />
    <TwToggle v-model="studio.click.value" :disabled="!idle" :label="t('studio.song.click')" data-testid="studio-click" />
  </div>
</template>
