<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange } from '@/shared/ui';

/** Pro mode, the top of a strip: the gain before the effects (trim), and the waveform turned upside down (phase). */
const { trimDb = 0, phase = false, name } = defineProps<{ trimDb?: number; phase?: boolean; name: string }>();
const emit = defineEmits<{ trim: [db: number]; phase: [on: boolean] }>();
const { t } = useI18n();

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
  </div>
</template>
