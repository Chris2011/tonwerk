<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange } from '@/shared/ui';
import { dbText, FADER, faderDb, faderPlace } from './levels';

/** A VCA fader (pro mode): moves the level of the tracks that follow it, mutes them all; plays nothing itself. */
const { name, volumeDb, mute } = defineProps<{ name: string; volumeDb: number; mute: boolean }>();
const emit = defineEmits<{ volume: [db: number]; mute: []; remove: [] }>();
const { t } = useI18n();

const fader = computed({ get: () => faderPlace(volumeDb), set: (v: number) => emit('volume', faderDb(v)) });
const vertical = '[direction:rtl] [writing-mode:vertical-lr] h-40 w-6';
</script>

<template>
  <li
    class="flex w-28 shrink-0 flex-col items-center gap-2 rounded-xl border border-dashed border-base-300 bg-base-100 p-2"
    data-testid="mixer-vca"
  >
    <div class="flex w-full items-center gap-1">
      <span class="min-w-0 flex-1 truncate text-center text-sm font-semibold" :title="name">{{ name }}</span>
      <TwButton
        size="xs"
        variant="ghost"
        square
        :aria-label="t('mixer.vcaRemove', { name })"
        data-testid="mixer-vca-remove"
        @click="emit('remove')"
        >✕</TwButton
      >
    </div>
    <!-- in a row, as in a strip: there the slider is as narrow as its class says -->
    <div class="flex items-end">
      <TwRange
        v-model="fader"
        :class="vertical"
        :min="FADER.min"
        :max="FADER.max"
        :step="0.5"
        :label="t('mixer.volume', { name })"
        data-testid="mixer-vca-fader"
      />
    </div>
    <span class="text-xs tabular-nums">{{ dbText(volumeDb) }} dB</span>
    <TwButton
      size="xs"
      :variant="mute ? 'primary' : 'outline'"
      :aria-pressed="mute"
      :aria-label="t('mixer.muteName', { name })"
      data-testid="mixer-vca-mute"
      @click="emit('mute')"
      >M</TwButton
    >
  </li>
</template>
