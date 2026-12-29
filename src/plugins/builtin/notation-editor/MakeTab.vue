<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard } from '@/shared/ui';
import { INSTRUMENTS } from './instruments';

/** A clip of notes without a tab: which instrument to write one for. */
const { ctx, clipId } = defineProps<{ ctx: PluginContext; clipId: string }>();
const { t } = useI18n();
const busy = shallowRef(false);

async function make(instrument: string): Promise<void> {
  busy.value = true;
  const result = await ctx.commands.execute<number>('notation-editor.fromNotes', { clipId, instrument });
  busy.value = false;
  if (!result.ok) {
    ctx.ui.toast({ kind: 'error', text: `errors.${result.error.code}`, params: result.error.params });
  } else if (result.value) {
    ctx.ui.toast({ kind: 'info', text: 'notation-editor.make.left', params: { count: result.value } });
  }
}
</script>

<template>
  <TwCard data-testid="tab-make">
    <h2 class="font-display text-xl font-semibold">{{ t('notation-editor.make.title') }}</h2>
    <p class="opacity-70">{{ t('notation-editor.make.text') }}</p>
    <div class="flex flex-wrap gap-2">
      <TwButton
        v-for="({ icon }, id) in INSTRUMENTS"
        :key="id"
        variant="outline"
        :disabled="busy"
        :data-testid="`tab-make-${id}`"
        @click="make(id)"
        >{{ icon }} {{ t(`notation-editor.instruments.${id}.name`) }}</TwButton
      >
    </div>
  </TwCard>
</template>
