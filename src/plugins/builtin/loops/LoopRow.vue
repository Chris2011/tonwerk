<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton, TwIconButton, TwInput, TwToggle } from '@/shared/ui';

/**
 * A loop: hear it, add it – one of one's own also renamed and deleted. `inKey`: a recording, whether it goes to the key of
 * the song; undefined hides the switch.
 */
const {
  name,
  heard,
  own,
  busy,
  inKey = undefined,
} = defineProps<{ name: string; heard: boolean; own?: boolean; busy: boolean; inKey?: boolean }>();
const emit = defineEmits<{ hear: []; add: []; rename: [name: string]; remove: []; inKey: [on: boolean] }>();
const { t } = useI18n();
const rename = (event: Event) => emit('rename', (event.target as HTMLInputElement).value);
</script>

<template>
  <li class="flex flex-wrap items-center gap-2 rounded-lg border border-base-300 bg-base-100 p-2" data-testid="loop">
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
    <span v-if="inKey !== undefined" class="w-full">
      <TwToggle
        :model-value="inKey"
        :label="t('loops.inKey')"
        :disabled="busy"
        data-testid="loop-in-key"
        @update:model-value="emit('inKey', $event)"
      />
    </span>
  </li>
</template>
