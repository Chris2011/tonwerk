<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwIconButton, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import type { TunerMode } from './tunerTarget';
import { A4_RANGE, type TunerDisplay } from './useTuner';

/** Mode, instrument and tuning, scale and running line on/off, and (pro mode) concert pitch. */
const instrument = defineModel<string>('instrument', { required: true });
const tuningId = defineModel<string>('tuningId', { required: true });
const mode = defineModel<TunerMode>('mode', { required: true });
const a4 = defineModel<number>('a4', { required: true });
const showScale = defineModel<boolean>('showScale', { required: true });
const showTrace = defineModel<boolean>('showTrace', { required: true });
const display = defineModel<TunerDisplay>('display', { required: true });
const {
  instruments,
  tuningIds,
  pro = false,
} = defineProps<{
  instruments: readonly string[];
  /** Tunings of the chosen instrument. */
  tuningIds: readonly string[];
  pro?: boolean;
}>();
const { t } = useI18n();

const modes = computed(() => [
  { value: 'auto' as const, label: t('tuner.mode.auto'), title: t('tuner.mode.autoHint') },
  { value: 'manual' as const, label: t('tuner.mode.manual'), title: t('tuner.mode.manualHint') },
]);
const displays = computed(() => [
  { value: 'buttons' as const, label: t('tuner.display.buttons') },
  { value: 'headstock' as const, label: t('tuner.display.headstock') },
]);
const instrumentOptions = computed(() => instruments.map((id) => ({ value: id, label: t(`tuner.instruments.${id}`) })));
const tunings = computed(() => tuningIds.map((id) => ({ value: id, label: t(`tuner.tunings.${id}`) })));
const step = (delta: number) => (a4.value = Math.min(A4_RANGE.max, Math.max(A4_RANGE.min, a4.value + delta)));
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-3">
    <TwSegmentedControl v-model="mode" :options="modes" :label="t('tuner.mode.label')" test-id-prefix="tuner-mode" />
    <TwSelect
      v-model="instrument"
      :options="instrumentOptions"
      :label="t('tuner.instrument')"
      class="w-auto"
      data-testid="tuner-instrument"
    />
    <TwSelect
      v-if="tunings.length > 1"
      v-model="tuningId"
      :options="tunings"
      :label="t('tuner.tuning')"
      class="w-auto"
      data-testid="tuner-tuning"
    />
    <TwSegmentedControl v-model="display" :options="displays" :label="t('tuner.display.label')" test-id-prefix="tuner-display" />
    <TwToggle v-model="showScale" :label="t('tuner.scale.show')" data-testid="tuner-show-scale" />
    <TwToggle v-model="showTrace" :label="t('tuner.trace.show')" data-testid="tuner-show-trace" />
    <div v-if="pro" class="flex items-center gap-1" role="group" :aria-label="t('tuner.a4.label')">
      <TwIconButton size="sm" :label="t('tuner.a4.lower')" :disabled="a4 <= A4_RANGE.min" @click="step(-1)">−</TwIconButton>
      <span class="min-w-24 text-center text-sm tabular-nums" data-testid="tuner-a4">{{ t('tuner.a4.value', { hz: a4 }) }}</span>
      <TwIconButton size="sm" :label="t('tuner.a4.raise')" :disabled="a4 >= A4_RANGE.max" @click="step(1)">+</TwIconButton>
    </div>
  </div>
</template>
