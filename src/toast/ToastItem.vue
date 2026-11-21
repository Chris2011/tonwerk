<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { tr } from '@/shared/i18n/i18n';
import type { Toast } from './toasts';
import { TwAlert, TwIconButton } from '@/shared/ui';

const { toast } = defineProps<{ toast: Toast }>();
const emit = defineEmits<{ dismiss: [id: number] }>();
const { t } = useI18n();

const ICONS = { info: '♪', success: '✓', error: '⚠' } as const;
</script>

<template>
  <TwAlert :tone="toast.kind" :icon="ICONS[toast.kind]" class="max-w-lg shadow-lg" data-testid="toast">
    <p>{{ tr(toast.text, toast.params) }}</p>
    <template #actions>
      <TwIconButton size="xs" :label="t('toast.close')" @click="emit('dismiss', toast.id)">✕</TwIconButton>
    </template>
  </TwAlert>
</template>
