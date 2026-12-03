<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { ServiceMap } from '@/plugin-api';
import { TwPianoKeyboard } from '@/shared/ui';

type PlayedInput = Parameters<Parameters<ServiceMap['playAlong']['registerAdapter']>[0]['start']>[0] extends (input: infer I) => void
  ? I
  : never;

/** The screen keyboard to play along on: a key pressed is a played note, on the page clock less the output latency. */
const {
  report,
  latencyMs,
  from = 48,
  to = 84,
} = defineProps<{
  report: (input: PlayedInput) => void;
  latencyMs: () => number;
  from?: number;
  to?: number;
}>();
const { t } = useI18n();
const down = shallowRef<number[]>([]);
function press(midi: number): void {
  report({ kind: 'note', pitch: midi, time: performance.now() - latencyMs() });
  down.value = [...down.value, midi];
}
const release = (midi: number) => (down.value = down.value.filter((m) => m !== midi));
</script>

<template>
  <TwPianoKeyboard
    :from="from"
    :to="to"
    :pressed="down"
    labels="c"
    :label="t('play-keys.screen')"
    data-testid="play-keys-screen"
    @note-on="press"
    @note-off="release"
  />
</template>
