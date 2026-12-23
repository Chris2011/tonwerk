<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';

/** On touch screens: what the head of a track has no room for there. With a mouse the head shows all of it. */
const { name, lines, takes, frozen } = defineProps<{ name: string; lines: boolean; takes: number; frozen?: boolean | undefined }>();
const emit = defineEmits<{ lines: []; takes: []; freeze: []; remove: [] }>();
const { t } = useI18n();
</script>

<template>
  <div class="hidden flex-wrap items-center gap-2 text-sm pointer-coarse:flex" data-testid="studio-track-more">
    <span class="font-semibold">{{ name }}</span>
    <TwButton
      size="sm"
      :variant="lines ? 'primary' : 'outline'"
      :aria-pressed="lines"
      data-testid="studio-more-lines"
      @click="emit('lines')"
      >〰 {{ t('studio.tracks.line') }}</TwButton
    >
    <TwButton v-if="takes" size="sm" variant="outline" data-testid="studio-more-takes" @click="emit('takes')">{{
      t('studio.tracks.takes', { n: takes }, takes)
    }}</TwButton>
    <TwButton
      v-if="frozen !== undefined"
      size="sm"
      :variant="frozen ? 'primary' : 'outline'"
      :title="t('studio.tracks.freezeHint')"
      :aria-pressed="frozen"
      data-testid="studio-more-freeze"
      @click="emit('freeze')"
      >❄ {{ t('studio.tracks.freezeShort') }}</TwButton
    >
    <TwButton size="sm" variant="outline" data-testid="studio-more-delete" @click="emit('remove')"
      >✕ {{ t('studio.arrange.delete') }}</TwButton
    >
  </div>
</template>
