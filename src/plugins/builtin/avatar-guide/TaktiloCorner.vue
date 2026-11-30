<script setup lang="ts">
import { onClickOutside, onKeyStroke, useIntervalFn, useTimeoutFn } from '@vueuse/core';
import { computed, shallowRef, useTemplateRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwCard } from '@/shared/ui';
import type { Pose } from './figure';
import type { Guide } from './guide';
import TaktiloStage from './TaktiloStage.vue';

/**
 * Taktilo in the corner: a click opens his speech bubble with the ways to help (the help with its question field, his
 * page) and the off switch. He says hello (talking), then listens; he stands still while Tonwerk plays or listens.
 */
const { ctx, guide } = defineProps<{ ctx: PluginContext; guide: Guide }>();
const { t } = useI18n();
const root = useTemplateRef<HTMLElement>('root');
const open = shallowRef(false);
const greeting = shallowRef(false);
const { start: greet } = useTimeoutFn(() => (greeting.value = false), 1800, { immediate: false });
const pose = computed<Pose>(() => (!open.value ? 'idle' : greeting.value ? 'talking' : 'listening'));
const busy = shallowRef(guide.busy());
useIntervalFn(() => (busy.value = guide.busy()), 500);

function toggle(): void {
  open.value = !open.value;
  greeting.value = open.value;
  if (open.value) {
    greet();
  }
}
const close = () => (open.value = false);
onClickOutside(root, close);
onKeyStroke('Escape', () => open.value && close());

async function act(command: string): Promise<void> {
  close();
  await ctx.commands.execute(command);
}
function switchOff(): void {
  close();
  guide.shown.value = false;
  ctx.ui.toast({ kind: 'info', text: 'avatar-guide.corner.offToast' });
}
</script>

<template>
  <div ref="root" class="flex flex-col items-end gap-2" data-testid="taktilo-corner">
    <TwCard v-if="open" class="w-64 shadow-lg" role="dialog" :aria-label="t('avatar-guide.name')" data-testid="taktilo-bubble">
      <p aria-live="polite">{{ t('avatar-guide.corner.hello') }}</p>
      <div class="mt-3 flex flex-col gap-2">
        <TwButton size="sm" variant="primary" data-testid="taktilo-ask" @click="act('app.help')">{{
          t('avatar-guide.corner.ask')
        }}</TwButton>
        <TwButton size="sm" data-testid="taktilo-meet" @click="act('avatar-guide.open')">{{ t('avatar-guide.open') }}</TwButton>
        <TwButton size="sm" variant="ghost" data-testid="taktilo-off" @click="switchOff">{{ t('avatar-guide.corner.off') }}</TwButton>
      </div>
    </TwCard>
    <TwButton
      variant="bare"
      class="block h-24 w-20 cursor-pointer rounded-box sm:h-28 sm:w-24"
      :aria-label="t(open ? 'avatar-guide.corner.close' : 'avatar-guide.corner.open')"
      :aria-expanded="open"
      data-testid="taktilo-button"
      @click="toggle"
    >
      <TaktiloStage :pose="pose" :paused="busy" :label="t('avatar-guide.name')">
        <span class="text-2xl" aria-hidden="true">♪</span>
      </TaktiloStage>
    </TwButton>
  </div>
</template>
