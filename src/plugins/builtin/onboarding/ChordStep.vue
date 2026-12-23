<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote } from '@/plugin-api';
import { TwButton, TwChordDiagram, TwPianoKeyboard } from '@/shared/ui';
import type { Instrument } from './answers';
import ConfettiBurst from './ConfettiBurst.vue';
import FingerLegend from './FingerLegend.vue';
import type { ChordSound, Onboarding } from './onboarding';
import { useChordListener } from './useChordListener';

/**
 * The first success: play E minor – the app hears it and celebrates. Guitars and the ukulele get a chord box,
 * the piano the keys to press (on a real piano or right here on the screen).
 */
const { onboarding } = defineProps<{ onboarding: Onboarding }>();
const { t } = useI18n();
const listener = useChordListener(onboarding);

interface Box {
  kind: 'box';
  sound: ChordSound;
  /** Per string, lowest first: fret (0 open, null not played) and finger (1 index … 4 little finger). */
  frets: (number | null)[];
  fingers: (number | null)[];
  strings: string[];
}
interface Keys {
  kind: 'keys';
  sound: ChordSound;
  /** Key → finger of the right hand (1 thumb … 5 little finger). */
  fingers: Record<number, number>;
}
const GUITAR: Box = {
  kind: 'box',
  // All six strings, low to high, strummed.
  sound: { instrument: 'guitar', notes: [40, 47, 52, 55, 59, 64], strum: 0.04 },
  frets: [0, 2, 2, 0, 0, 0],
  fingers: [null, 2, 3, null, null, null],
  strings: ['E', 'A', 'D', 'G', 'B', 'E'],
};
/** How E minor is played, per instrument that plays chords; the first chosen one wins. */
const SHAPES: Partial<Record<Instrument, Box | Keys>> = {
  acoustic: GUITAR,
  electric: GUITAR,
  ukulele: {
    kind: 'box',
    sound: { instrument: 'ukulele', notes: [67, 64, 67, 71], strum: 0.04 },
    frets: [0, 4, 3, 2],
    fingers: [null, 3, 2, 1],
    strings: ['G', 'C', 'E', 'A'],
  },
  piano: { kind: 'keys', sound: { instrument: 'piano', notes: [64, 67, 71], strum: 0 }, fingers: { 64: 1, 67: 3, 71: 5 } },
};
const shape = computed(() => onboarding.answers.value.instruments.map((i) => SHAPES[i]).find((s) => s !== undefined) ?? GUITAR);
const usedFingers = computed(() =>
  shape.value.kind === 'box' ? shape.value.fingers.filter((f) => f !== null) : Object.values(shape.value.fingers),
);
/** Guitars count fingers from the index finger, the piano from the thumb. */
const SCHEMES = { box: 'guitar', keys: 'piano' } as const;
/** "o" and "×" as far as the box shows them, for the legend. */
const marks = computed(() => {
  const frets = shape.value.kind === 'box' ? shape.value.frets : [];
  return (['open', 'muted'] as const).filter((m) => frets.some((f) => (m === 'open' ? f === 0 : f === null)));
});
/** The grip in words, for screen readers: each finger and where it goes. */
const gripText = computed(() => {
  const s = shape.value;
  const steps =
    s.kind === 'box'
      ? s.frets.flatMap((fret, i) =>
          fret
            ? [
                t('onboarding.chord.gripString', {
                  finger: s.fingers[i],
                  name: t(`onboarding.fingers.guitar.${s.fingers[i]}`),
                  string: s.strings[i],
                  fret,
                }),
              ]
            : [],
        )
      : Object.entries(s.fingers).map(([midi, finger]) =>
          t('onboarding.chord.gripKey', {
            finger,
            name: t(`onboarding.fingers.piano.${finger}`),
            key: t(`onboarding.chord.notes.${midi}`),
          }),
        );
  return `${t('onboarding.chord.name')}: ${steps.join(', ')}`;
});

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
  heard: { tone: 'text-warning', text: () => t('onboarding.chord.heard', { chord: showNote(listener.heard.value ?? '') }) },
  error: { tone: 'text-error', text: () => t(`errors.${listener.error.value!.code}`, listener.error.value!.params ?? {}) },
  success: { tone: 'text-success font-semibold', text: () => t('onboarding.chord.success') },
} as const;
const line = computed(() => LINES[state.value]);

/** The chord to hear first; while it sounds, listening ignores it – it must not count as played. */
async function reference(): Promise<void> {
  const { instrument, notes, strum } = shape.value.sound;
  listener.mute(3 + notes.length * strum);
  listener.mute(await onboarding.playChord(instrument, notes, strum));
}
const LISTEN = { idle: 'onboarding.chord.listen', starting: 'onboarding.chord.starting', listening: 'onboarding.chord.stop' } as const;
</script>

<template>
  <div class="relative space-y-4 text-center">
    <div class="flex min-h-48 items-center justify-center">
      <TwChordDiagram
        v-if="shape.kind === 'box'"
        :frets="shape.frets"
        :fingers="shape.fingers"
        :strings="shape.strings"
        :label="gripText"
      />
      <TwPianoKeyboard
        v-else
        :label="gripText"
        :from="60"
        :to="72"
        :marked="Object.keys(shape.fingers).map(Number)"
        :fingers="shape.fingers"
        :pressed="held"
        labels="white"
        @note-on="keyOn"
        @note-off="keyOff"
      />
    </div>
    <FingerLegend :scheme="SCHEMES[shape.kind]" :used="usedFingers" :marks="marks" />
    <div class="flex flex-wrap justify-center gap-2">
      <TwButton variant="outline" data-testid="onboarding-chord-reference" @click="reference"
        >🔊 {{ t('onboarding.chord.reference') }}</TwButton
      >
      <TwButton
        variant="primary"
        :disabled="listener.status.value === 'starting'"
        data-testid="onboarding-chord-listen"
        @click="listener.toggle()"
      >
        {{ t(LISTEN[listener.status.value]) }}
      </TwButton>
    </div>
    <p class="min-h-12 text-lg" :class="line.tone" aria-live="polite" data-testid="onboarding-chord-status">{{ line.text() }}</p>
    <ConfettiBurst v-if="listener.success.value" />
  </div>
</template>
