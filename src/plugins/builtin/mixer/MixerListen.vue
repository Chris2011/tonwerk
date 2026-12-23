<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwToggle } from '@/shared/ui';

/** How the mix is heard, only here: in mono (both modes) and dimmed (pro mode, or while on). Never saved, never exported. */
const { mono, dim, pro } = defineProps<{ mono: boolean; dim: boolean; pro: boolean }>();
const emit = defineEmits<{ set: [change: { mono?: boolean; dim?: boolean }] }>();
const { t } = useI18n();

const monoModel = computed({ get: () => mono, set: (on: boolean) => emit('set', { mono: on }) });
const dimModel = computed({ get: () => dim, set: (on: boolean) => emit('set', { dim: on }) });
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-4 gap-y-2" data-testid="mixer-listen">
    <TwToggle
      v-model="monoModel"
      :label="t(pro ? 'mixer.mono' : 'mixer.monoPlain')"
      :title="t('mixer.monoHint')"
      data-testid="mixer-mono"
    />
    <TwToggle v-if="pro || dim" v-model="dimModel" :label="t('mixer.dim')" data-testid="mixer-dim" />
  </div>
</template>
