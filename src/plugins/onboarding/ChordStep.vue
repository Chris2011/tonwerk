<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwPianoKeyboard } from '@/shared/ui';
import type { Instrument } from './answers';
import ChordDiagram from './ChordDiagram.vue';
import ConfettiBurst from './ConfettiBurst.vue';
import type { Onboarding } from './onboarding';
import { useChordListener } from './useChordListener';

/**
 * The first success: play E minor – the app hears it and celebrates. Guitars and the ukulele get a chord box,
 * the piano the keys to press (on a real piano or right here on the screen).
 */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const listener = useChordListener(onboarding);

/** How E minor is played, per instrument that plays chords; the first chosen one wins. */
const SHAPES: Partial<Record<Instrument, { kind: 'box'; frets: number[]; strings: string[] } | { kind: 'keys'; keys: number[] }>> = {
  acoustic: { kind: 'box', frets: [0, 2, 2, 0, 0, 0], strings: ['E', 'A', 'D', 'G', 'B', 'E'] },
  electric: { kind: 'box', frets: [0, 2, 2, 0, 0, 0], strings: ['E', 'A', 'D', 'G', 'B', 'E'] },
  ukulele: { kind: 'box', frets: [0, 4, 3, 2], strings: ['G', 'C', 'E', 'A'] },
  piano: { kind: 'keys', keys: [64, 67, 71] },
};
const shape = computed(() => onboarding.answers.value.instruments.map((i) => SHAPES[i]).find((s) => s !== undefined) ?? SHAPES.acoustic!);

/** Keys held on the screen keyboard. */
const held = shallowRef<number[]>([]);
function keyOn(midi: number): void {
  held.value = [...held.value, midi];
  listener.pressed(held.value);
}
const keyOff = (midi: number) => (held.value = held.value.filter((m) => m !== midi));

/** The line under it, always there: what to do, what is heard, or the praise. */
const state = computed(() => {
  if (listener.success.value) {
    return 'success';
  }
  if (listener.error.value) {
    return 'error';
  }
  if (listener.status.value !== 'listening') {
    return 'idle';
  }
  return listener.heard.value ? 'heard' : 'listening';
});
const LINES = {
  idle: { tone: 'opacity-70', text: () => t('onboarding.chord.idle') },
  listening: { tone: 'opacity-70', text: () => t('onboarding.chord.listening') },
  heard: { tone: 'text-warning', text: () => t('onboarding.chord.heard', { chord: listener.heard.value }) },
  error: { tone: 'text-error', text: () => t(`errors.${listener.error.value!.code}`, listener.error.value!.params ?? {}) },
  success: { tone: 'text-success font-semibold', text: () => t('onboarding.chord.success') },
} as const;
const line = computed(() => LINES[state.value]);
</script>

<template>
  <div class="relative space-y-4 text-center">
    <div class="flex min-h-56 items-center justify-center">
      <ChordDiagram v-if="shape.kind === 'box'" :frets="shape.frets" :strings="shape.strings" :label="t('onboarding.chord.diagram')" />
      <TwPianoKeyboard
        v-else
        :label="t('onboarding.chord.keys')"
        :from="60"
        :to="72"
        :marked="shape.keys"
        :pressed="held"
        labels="white"
        @note-on="keyOn"
        @note-off="keyOff"
      />
    </div>
    <TwButton
      variant="primary"
      :disabled="listener.status.value !== 'idle'"
      data-testid="onboarding-chord-listen"
      @click="listener.start()"
    >
      {{ t('onboarding.chord.listen') }}
    </TwButton>
    <p class="min-h-12 text-lg" :class="line.tone" aria-live="polite" data-testid="onboarding-chord-status">{{ line.text() }}</p>
    <ConfettiBurst v-if="listener.success.value" />
  </div>
</template>
