<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwSelect } from '@/shared/ui';

/** For the chosen recording, when the audio tools are on: louder to the top, backwards, the quiet cut out. */
const { pro, busy } = defineProps<{ pro: boolean; busy: boolean }>();
const emit = defineEmits<{ normalise: [targetDb: number]; reverse: []; strip: [thresholdDb: number] }>();
const { t } = useI18n();

// pro mode: how loud the top is, from how quiet a part is silence
const target = shallowRef('-1');
const threshold = shallowRef('-50');
const targets = computed(() => ['-0.1', '-1', '-3', '-6'].map((v) => ({ value: v, label: t('studio.tools.top', { db: v }) })));
const thresholds = computed(() => ['-60', '-50', '-40', '-30'].map((v) => ({ value: v, label: t('studio.tools.below', { db: v }) })));
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" data-testid="studio-clip-audio-tools">
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-normalise" @click="emit('normalise', Number(target))">{{
      t('studio.tools.normalise')
    }}</TwButton>
    <TwSelect v-if="pro" v-model="target" size="sm" :options="targets" :label="t('studio.tools.targetLabel')" />
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-reverse" @click="emit('reverse')">{{
      t('studio.tools.reverse')
    }}</TwButton>
    <TwButton size="sm" variant="outline" :disabled="busy" data-testid="studio-strip" @click="emit('strip', Number(threshold))">{{
      t('studio.tools.strip')
    }}</TwButton>
    <TwSelect v-if="pro" v-model="threshold" size="sm" :options="thresholds" :label="t('studio.tools.thresholdLabel')" />
  </div>
</template>
