<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwIconButton, TwInput } from '@/shared/ui';

/** A loop: hear it, add it – one of one's own also renamed and deleted. */
const { name, heard, own, busy } = defineProps<{ name: string; heard: boolean; own?: boolean; busy: boolean }>();
const emit = defineEmits<{ hear: []; add: []; rename: [name: string]; remove: [] }>();
const { t } = useI18n();
const rename = (event: Event) => emit('rename', (event.target as HTMLInputElement).value);
</script>

<template>
  <li class="flex items-center gap-2 rounded-lg border border-base-300 bg-base-100 p-2" data-testid="loop">
    <TwIconButton
      :variant="heard ? 'primary' : 'outline'"
      :label="t(heard ? 'loops.stop' : 'loops.hear', { name })"
      :aria-pressed="heard"
      data-testid="loop-hear"
      @click="emit('hear')"
      >{{ heard ? '■' : '▶' }}</TwIconButton
    >
    <TwInput
      v-if="own"
      :model-value="name"
      class="min-w-0 flex-1"
      :aria-label="t('loops.rename')"
      data-testid="loop-rename"
      @change="rename"
    />
    <span v-else class="min-w-0 flex-1 truncate font-semibold">{{ name }}</span>
    <TwIconButton
      v-if="own"
      size="sm"
      variant="ghost"
      :label="t('loops.remove', { name })"
      data-testid="loop-remove"
      @click="emit('remove')"
      >✕</TwIconButton
    >
    <TwButton
      size="sm"
      variant="outline"
      :disabled="busy"
      :aria-label="t('loops.addNamed', { name })"
      data-testid="loop-add"
      @click="emit('add')"
      >＋ {{ t('loops.add') }}</TwButton
    >
  </li>
</template>
