<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange, TwSelect } from '@/shared/ui';

/**
 * Pro mode, the top of a strip: the gain before the effects (trim), the waveform turned upside down (phase), and the
 * VCA fader it follows.
 */
const {
  trimDb = 0,
  phase = false,
  name,
  vca = '',
  vcas = [],
} = defineProps<{ trimDb?: number; phase?: boolean; name: string; vca?: string; vcas?: readonly { id: string; name: string }[] }>();
const emit = defineEmits<{ trim: [db: number]; phase: [on: boolean]; vca: [id: string] }>();
const { t } = useI18n();
const vcaOptions = computed(() => [{ value: '', label: t('mixer.noVca') }, ...vcas.map((v) => ({ value: v.id, label: v.name }))]);

const trim = computed({ get: () => trimDb, set: (db: number) => emit('trim', db) });
</script>

<template>
  <div class="flex w-full flex-col items-center gap-1 border-b border-base-300 pb-2" data-testid="mixer-trim">
    <TwRange v-model="trim" :min="-24" :max="24" :step="0.5" :label="t('mixer.trim', { name })" />
    <div class="flex w-full items-center justify-between gap-1 text-xs">
      <span class="tabular-nums">{{ t('mixer.trimDb', { db: (trimDb > 0 ? '+' : '') + trimDb }) }}</span>
      <TwButton
        size="xs"
        :variant="phase ? 'primary' : 'outline'"
        :aria-pressed="phase"
        :aria-label="t('mixer.phase', { name })"
        data-testid="mixer-phase"
        @click="emit('phase', !phase)"
        >Ø</TwButton
      >
    </div>
    <TwSelect
      v-if="vcas.length"
      :model-value="vca"
      size="sm"
      class="w-full"
      :options="vcaOptions"
      :label="t('mixer.vcaOf', { name })"
      data-testid="mixer-vca-choose"
      @update:model-value="emit('vca', $event)"
    />
  </div>
</template>
