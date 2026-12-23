<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { showNote, type PluginContext } from '@/plugin-api';
import { TwButton, TwChordDiagram } from '@/shared/ui';
import { GUITAR_STRINGS, notesOf } from './chordSong';
import ExerciseFeedback from './ExerciseFeedback.vue';
import { GROUP_GAP, playNotes, preloadNotes } from './tone';
import type { AnswerEvent, ChordShape, Exercise } from './types';
import { useHeardChord } from './useHeardChord';

/**
 * Built-in exercise type `play-chords`, with wait mode: guitar chords one after the other, each with its shape; the
 * microphone moves it on when the right one sounds. A chord that will not be recognised may be skipped – a beginner's
 * buzzing string must not block the path. Data: `title` (i18n key), `chords` (shapes, no chord twice in a row) and, for
 * a song, `song` (`chordSong.ts`).
 * shortcut: shapes for right-handed players; mirror them when the app knows the hand outside the assistant
 */
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const data = computed(() => props.exercise as unknown as { title: string; chords: ChordShape[] });

const position = shallowRef(0);
const finished = computed(() => position.value >= data.value.chords.length);
const chord = computed(() => data.value.chords[Math.min(position.value, data.value.chords.length - 1)]!);
const mic = useHeardChord(props.ctx, (name) => {
  if (!finished.value && name === chord.value.name) {
    emit('answer', { item: `chord:${name}`, correct: true });
    position.value++;
  }
});
preloadNotes(props.ctx, data.value.chords.flatMap(notesOf), 'guitar');

/** The chord to hear first, strummed; meanwhile the microphone does not listen. */
const STRUM = 0.04;
async function reference(): Promise<void> {
  const { engine } = props.ctx.services.get('audio');
  await engine.resume();
  const at = engine.context.currentTime + 0.05;
  mic.mute(GROUP_GAP + 0.8);
  notesOf(chord.value).forEach((note, i) => playNotes(props.ctx, [note], at + i * STRUM, 'guitar'));
}

const strings = computed(() => GUITAR_STRINGS.map(({ name }) => t(`learn-path.letters.${name}`)));
/** The grip in words, for screen readers. */
const label = computed(() => {
  const { name, frets, fingers } = chord.value;
  const steps = frets.flatMap((fret, i) =>
    fret ? [t('learn-path.playChords.grip', { finger: fingers[i], string: strings.value[i], fret })] : [],
  );
  return `${showNote(name)}: ${steps.join(', ')}`;
});
const line = computed(() => {
  if (mic.error.value) {
    return t(`errors.${mic.error.value.code}`, mic.error.value.params ?? {});
  }
  if (mic.status.value !== 'on') {
    return t('learn-path.playChords.hint');
  }
  return mic.heard.value ? t('learn-path.playChords.heard', { chord: showNote(mic.heard.value) }) : t('learn-path.playChords.listening');
});
const LOOKS = { done: 'text-success', now: 'bg-primary text-primary-content', next: 'opacity-60' } as const;
const lookOf = (index: number) => {
  if (index < position.value) {
    return LOOKS.done;
  }
  return index === position.value ? LOOKS.now : LOOKS.next;
};
const MIC = { idle: 'learn-path.play.mic', starting: 'learn-path.play.starting', on: 'learn-path.play.stopListening' } as const;
</script>

<template>
  <div class="flex flex-col items-center gap-4 text-center">
    <p class="grow-0 font-display text-2xl font-semibold">{{ t(data.title) }}</p>
    <ol
      class="flex flex-wrap justify-center gap-1 font-medium"
      :aria-label="t('learn-path.playChords.sequence')"
      data-testid="chord-sequence"
    >
      <li
        v-for="(shape, index) in data.chords"
        :key="index"
        class="rounded px-2 py-0.5"
        :class="lookOf(index)"
        :data-now="index === position"
        :aria-current="index === position ? 'step' : undefined"
      >
        {{ shape.name }}
      </li>
    </ol>
    <p class="grow-0 font-display text-4xl font-semibold" data-testid="chord-name">{{ showNote(chord.name) }}</p>
    <TwChordDiagram :key="position" :frets="chord.frets" :fingers="chord.fingers" :strings="strings" :label="label" animated />
    <div class="flex flex-wrap justify-center gap-2">
      <TwButton size="sm" variant="outline" data-testid="play-reference" @click="reference"
        >🔊 {{ t('learn-path.play.reference') }}</TwButton
      >
      <TwButton size="sm" variant="primary" :disabled="mic.status.value === 'starting'" data-testid="play-mic" @click="mic.toggle()">
        🎙️ {{ t(MIC[mic.status.value]) }}
      </TwButton>
      <TwButton v-if="!finished" size="sm" variant="ghost" data-testid="chord-skip" @click="position++">{{
        t('learn-path.playChords.skip')
      }}</TwButton>
    </div>
    <ExerciseFeedback class="w-full" :state="finished ? 'right' : 'none'" :hint="line" @next="emit('done')" />
  </div>
</template>
