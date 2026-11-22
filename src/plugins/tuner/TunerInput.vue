<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwSelect } from '@/shared/ui';
import type { ChannelChoice } from './useTuner';

/**
 * Pro mode: which input to listen to – a USB audio interface, a headset … – and which of its channels
 * (all mixed, or e.g. input 2 where the guitar is plugged in).
 */
const deviceId = defineModel<string>('deviceId', { required: true });
const channel = defineModel<ChannelChoice>('channel', { required: true });
const { devices, channels } = defineProps<{ devices: readonly { id: string; label: string }[]; channels: number }>();
const { t } = useI18n();

const deviceOptions = computed(() => [
  { value: '', label: t('tuner.input.default') },
  // The browser's own "default" entry is the same as ours; unnamed devices get a number until access is allowed.
  ...devices.filter((d) => d.id !== 'default').map((d, i) => ({ value: d.id, label: d.label || t('tuner.input.unnamed', { n: i + 1 }) })),
]);
const channelOptions = computed(() => [
  { value: 'mix' as ChannelChoice, label: t('tuner.input.mix') },
  ...Array.from({ length: channels }, (_, i) => ({ value: `${i}` as ChannelChoice, label: t('tuner.input.channel', { n: i + 1 }) })),
]);
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-3" data-testid="tuner-input">
    <TwSelect
      v-model="deviceId"
      :options="deviceOptions"
      :label="t('tuner.input.device')"
      class="w-auto max-w-64"
      data-testid="tuner-device"
    />
    <TwSelect
      v-model="channel"
      :options="channelOptions"
      :label="t('tuner.input.channelLabel')"
      class="w-auto"
      data-testid="tuner-channel"
    />
  </div>
</template>
