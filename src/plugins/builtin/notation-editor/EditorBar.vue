<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import SaveTab from './SaveTab.vue';

/** Play, undo, save – and where the cursor is, for eyes and screen readers. */
const { ctx, playing, empty, where } = defineProps<{ ctx: PluginContext; playing: boolean; empty: boolean; where: string }>();
const emit = defineEmits<{ play: [] }>();
const { t } = useI18n();
const savingAs = shallowRef(false);
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <TwButton :variant="playing ? 'default' : 'primary'" :disabled="empty && !playing" data-testid="tab-play" @click="emit('play')">
      {{ playing ? `■ ${t('notation-editor.stop')}` : `▶ ${t('notation-editor.play')}` }}
    </TwButton>
    <TwButton variant="ghost" size="sm" data-testid="tab-undo" @click="ctx.commands.execute('edit.undo')"
      >↶ {{ t('notation-editor.undo') }}</TwButton
    >
    <TwButton variant="ghost" size="sm" :disabled="empty" data-testid="tab-save" @click="savingAs = true"
      >⤓ {{ t('notation-editor.saveAs') }}</TwButton
    >
    <slot />
    <span class="text-sm opacity-70 sm:ms-auto" role="status" data-testid="tab-where">{{ where }}</span>
    <SaveTab v-model:open="savingAs" :ctx="ctx" />
  </div>
</template>
