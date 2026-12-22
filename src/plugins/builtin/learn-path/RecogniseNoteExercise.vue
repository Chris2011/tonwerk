<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPianoKeyboard } from '@/shared/ui';
import ExerciseFeedback from './ExerciseFeedback.vue';
import NoteStaff from './NoteStaff.vue';
import { letterOf, type Clef } from './staff';
import type { AnswerEvent, Exercise } from './types';
import { playNotes, preloadNotes } from './tone';
import { useAttempt } from './useAttempt';
import { useNoteHint } from './useNoteHint';
import { usePlayedNotes } from './usePlayedNotes';

/**
 * Built-in exercise type `recognise-note`: a note on the staff; name it (letter buttons) or tap its key.
 * Data: `note` ("E4"), optional `clef` (treble), optional `answerWith` ("names" or "keys").
 */
interface RecogniseNote {
  note: string;
  clef?: Clef;
  answerWith?: 'names' | 'keys';
}
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const theory = props.ctx.services.get('theory');
const data = computed(() => props.exercise as unknown as RecogniseNote);
const midi = computed(() => theory.parseNote(data.value.note) ?? 60);
const { state, attempt } = useAttempt((event) => emit('answer', event));
const { missed, help, revealed } = useNoteHint(() => midi.value);

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
/** The octave of the note on the keys, from its C to the next. */
const from = computed(() => midi.value - (midi.value % 12));
/** Tried answers: the wrong ones turn red, the right one green. */
const triedLetters = shallowRef<string[]>([]);
const wrongKeys = shallowRef<number[]>([]);
function pickLetter(letter: string): void {
  // Answered letters keep their colour (a disabled button would turn grey), so they ignore further taps.
  if (state.value === 'right' || triedLetters.value.includes(letter)) {
    return;
  }
  triedLetters.value = [...triedLetters.value, letter];
  // The chosen note sounds – right or wrong, the ear learns along.
  playNotes(props.ctx, [noteOfLetter(letter)]);
  const right = letter === letterOf(midi.value);
  if (!right) {
    missed(noteOfLetter(letter));
  }
  attempt(data.value.note, right);
}
function pickKey(key: number): void {
  if (key !== midi.value && state.value !== 'right') {
    missed(key);
    wrongKeys.value = [...wrongKeys.value, key];
  }
  attempt(data.value.note, key === midi.value);
}
/** A letter as a note in the octave of the one on the staff (C … B). */
const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const noteOfLetter = (letter: string) => from.value + SEMITONES[letter]!;
const LETTER_LOOKS = { open: 'default', right: 'success', wrong: 'error' } as const;
const letterLook = (letter: string) => {
  if (!triedLetters.value.includes(letter)) {
    return LETTER_LOOKS.open;
  }
  return letter === letterOf(midi.value) ? LETTER_LOOKS.right : LETTER_LOOKS.wrong;
};
// A connected MIDI keyboard answers too (it listens by itself once connected in an exercise before).
usePlayedNotes(props.ctx, (key) => data.value.answerWith === 'keys' && pickKey(key));

/** A key on the screen sounds like a piano, then counts as played. */
function tap(key: number, then: (key: number) => void): void {
  playNotes(props.ctx, [key]);
  then(key);
}
preloadNotes(
  props.ctx,
  Array.from({ length: 13 }, (_, i) => from.value + i),
);
</script>

<template>
  <div class="flex flex-col gap-5">
    <p class="grow-0 text-center font-display text-2xl font-semibold">{{ t('learn-path.recognise.question') }}</p>
    <NoteStaff :midi="midi" :clef="data.clef" :label="t('learn-path.recognise.staff')" @play="playNotes(props.ctx, [midi])" />
    <TwPianoKeyboard
      v-if="data.answerWith === 'keys'"
      :label="t('learn-path.keys')"
      :from="from"
      :to="from + 12"
      labels="none"
      :marked="revealed ? [midi] : []"
      :right="state === 'right' ? [midi] : []"
      :wrong="wrongKeys"
      @note-on="(key: number) => tap(key, pickKey)"
    />
    <div v-else class="flex flex-wrap justify-center gap-2" role="group" :aria-label="t('learn-path.recognise.question')">
      <TwButton
        v-for="letter in LETTERS"
        :key="letter"
        size="lg"
        class="min-w-12"
        :aria-disabled="state === 'right' || triedLetters.includes(letter)"
        :variant="letterLook(letter)"
        :data-testid="`letter-${letter}`"
        @click="pickLetter(letter)"
      >
        {{ t(`learn-path.letters.${letter}`) }}
      </TwButton>
    </div>
    <ExerciseFeedback :state="state" :help="help" @next="emit('done')" />
  </div>
</template>
