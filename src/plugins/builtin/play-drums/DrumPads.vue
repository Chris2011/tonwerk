<script setup lang="ts">
import { onKeyStroke } from '@vueuse/core';
import { useI18n } from 'vue-i18n';
import type { ServiceMap } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import { PAD_KEYS } from './drums';

type PlayAlong = ServiceMap['playAlong'];
type Drum = PlayAlong['drums'][number];
type Report = Parameters<Parameters<PlayAlong['registerAdapter']>[0]['start']>[0];

/**
 * Drum pads on the screen, one per drum lane: tap them, or strike their keys (space, F, J, K, L). A hit counts as the
 * pad goes down, with the output latency taken off.
 */
const { report, drums, latencyMs } = defineProps<{ report: Report; drums: readonly Drum[]; latencyMs: () => number }>();
const { t } = useI18n();

const strike = (drum: Drum, time = performance.now()) => report({ kind: 'hit', drum, time: time - latencyMs() });
for (const drum of drums) {
  onKeyStroke(PAD_KEYS[drum], (event) => {
    if (!event.repeat) {
      event.preventDefault();
      strike(drum, event.timeStamp);
    }
  });
}
const keyName = (drum: Drum) => (PAD_KEYS[drum] === ' ' ? t('play-drums.space') : PAD_KEYS[drum].toUpperCase());
</script>

<template>
  <div class="mt-2 grid grid-cols-5 gap-2" data-testid="drum-pads">
    <TwButton
      v-for="drum in drums"
      :key="drum"
      class="h-20 flex-col"
      :aria-keyshortcuts="PAD_KEYS[drum] === ' ' ? 'Space' : PAD_KEYS[drum].toUpperCase()"
      :data-drum="drum"
      @pointerdown.prevent="strike(drum)"
    >
      <span>{{ t(`play-along.drums.${drum}`) }}</span>
      <span class="text-xs opacity-60">{{ keyName(drum) }}</span>
    </TwButton>
  </div>
</template>
