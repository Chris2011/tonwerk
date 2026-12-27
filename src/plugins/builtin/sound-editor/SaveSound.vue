<script setup lang="ts">
import { computedAsync } from '@vueuse/core';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { persisted, type PluginContext } from '@/plugin-api';
import { TwButton, TwSelect } from '@/shared/ui';

/** The sound as a file: MP3 or WAV; in pro mode every format of the export, and how good. */
const { ctx, disabled } = defineProps<{ ctx: PluginContext; disabled: boolean }>();
const emit = defineEmits<{ save: [params: object] }>();
const { t } = useI18n();

const pro = computed(() => ctx.services.get('settings').mode() === 'pro');
const LABELS: Record<string, string> = { wav: 'WAV', flac: 'FLAC', mp3: 'MP3', ogg: 'OGG', opus: 'Opus' };
const offered = computedAsync(() => ctx.services.get('audioExport').formats(), []);
const formats = computed(() => offered.value.map((value) => ({ value: value as string, label: LABELS[value] ?? value })));
const chosen = persisted(ctx.storage, 'format', 'wav');
const format = computed({
  get: () => (formats.value.some((f) => f.value === chosen.value) ? chosen.value : 'wav'),
  set: (value) => (chosen.value = value),
});
const whole = computed(() => format.value === 'wav' || format.value === 'flac');
const bits = persisted(ctx.storage, 'bits', '24');
const quality = persisted(ctx.storage, 'quality', 'good');
const qualities = computed(() =>
  whole.value
    ? ['16', '24', '32'].filter((n) => n !== '32' || format.value === 'wav').map((n) => ({ value: n, label: t(`export-audio.bits.${n}`) }))
    : ['small', 'good', 'best'].map((q) => ({ value: q, label: t(`export-audio.qualities.${q}.name`) })),
);
const how = computed({
  get: () => (!whole.value ? quality.value : format.value === 'flac' && bits.value === '32' ? '24' : bits.value),
  set: (value) => ((whole.value ? bits : quality).value = value),
});
const save = () => emit('save', { format: format.value, ...(whole.value ? { bits: Number(how.value) } : { quality: how.value }) });
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <template v-if="pro">
      <TwSelect v-model="format" :options="formats" :label="t('export-audio.format')" data-testid="sound-format" />
      <TwSelect v-model="how" :options="qualities" :label="t('export-audio.quality')" data-testid="sound-quality" />
      <TwButton variant="primary" :disabled="disabled" data-testid="sound-save" @click="save">{{ t('sound-editor.save') }}</TwButton>
    </template>
    <template v-else>
      <TwButton variant="primary" :disabled="disabled" data-testid="sound-save-mp3" @click="emit('save', { format: 'mp3' })">
        {{ t('sound-editor.saveAs', { format: 'MP3' }) }}
      </TwButton>
      <TwButton :disabled="disabled" data-testid="sound-save-wav" @click="emit('save', { format: 'wav', bits: 16 })">
        {{ t('sound-editor.saveAs', { format: 'WAV' }) }}
      </TwButton>
    </template>
  </div>
</template>
