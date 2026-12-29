<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppError, type PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';

/** Lets a MIDI keyboard write too; nothing where the browser knows none. */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();
const { midi } = ctx.services.get('input');
const names = shallowRef(midi.devices().map((d) => d.name));
const asked = shallowRef(false);

async function connect(): Promise<void> {
  try {
    names.value = (await midi.connect()).map((d) => d.name);
    asked.value = true;
  } catch (error) {
    const known = error instanceof AppError ? error : new AppError('unknown', String(error), { detail: String(error) });
    ctx.ui.toast({ kind: 'error', text: `errors.${known.code}`, params: known.params });
  }
}
</script>

<template>
  <div v-if="midi.supported()" class="text-sm" data-testid="staff-midi">
    <span v-if="names.length" class="opacity-70">🎹 {{ t('notation-editor.midi.connected', { names: names.join(', ') }) }}</span>
    <span v-else-if="asked" class="opacity-70">{{ t('notation-editor.midi.none') }}</span>
    <TwButton v-else size="sm" variant="ghost" @click="connect">🎹 {{ t('notation-editor.midi.connect') }}</TwButton>
  </div>
</template>
