<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwIconButton, TwSelect } from '@/shared/ui';

/** What is always at hand: the instrument, its tuning, and the gear that opens the other options. */
const instrument = defineModel<string>('instrument', { required: true });
const tuningId = defineModel<string>('tuningId', { required: true });
const { instruments, tuningIds } = defineProps<{
  instruments: readonly string[];
  /** Tunings offered for the chosen instrument. */
  tuningIds: readonly string[];
}>();
const emit = defineEmits<{ options: [] }>();
const { t } = useI18n();

const instrumentOptions = computed(() => instruments.map((id) => ({ value: id, label: t(`tuner.instruments.${id}`) })));
// Own tunings (`custom:<instrument>`) share one label.
const tuningLabel = (id: string) => t(id.startsWith('custom:') ? 'tuner.tunings.custom' : `tuner.tunings.${id}`);
const tunings = computed(() => tuningIds.map((id) => ({ value: id, label: tuningLabel(id) })));
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-2">
    <TwSelect
      v-model="instrument"
      :options="instrumentOptions"
      :label="t('tuner.instrument')"
      class="w-auto"
      data-testid="tuner-instrument"
      data-tour="tuner-instrument"
    />
    <TwSelect
      v-if="tunings.length > 1"
      v-model="tuningId"
      :options="tunings"
      :label="t('tuner.tuning')"
      class="w-auto"
      data-testid="tuner-tuning"
    />
    <TwIconButton :label="t('tuner.options.open')" data-testid="tuner-options-open" data-tour="tuner-options" @click="emit('options')"
      >⚙️</TwIconButton
    >
  </div>
</template>
