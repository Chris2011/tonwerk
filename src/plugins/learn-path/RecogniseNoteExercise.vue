<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPianoKeyboard } from '@/shared/ui';
import ExerciseFeedback from './ExerciseFeedback.vue';
import NoteStaff from './NoteStaff.vue';
import { letterOf, type Clef } from './staff';
import type { AnswerEvent, Exercise } from './types';
import { playNotes, preloadNotes } from './tone';
import { useAttempt } from './useAttempt';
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

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
/** The octave of the note on the keys, from its C to the next. */
const from = computed(() => midi.value - (midi.value % 12));
const pickLetter = (letter: string) => attempt(data.value.note, letter === letterOf(midi.value));
const pickKey = (key: number) => attempt(data.value.note, key === midi.value);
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
    <NoteStaff :midi="midi" :clef="data.clef" :label="t('learn-path.recognise.staff')" />
    <TwPianoKeyboard
      v-if="data.answerWith === 'keys'"
      :label="t('learn-path.keys')"
      :from="from"
      :to="from + 12"
      labels="none"
      :marked="state === 'right' ? [midi] : []"
      @note-on="(key: number) => tap(key, pickKey)"
    />
    <div v-else class="flex flex-wrap justify-center gap-2" role="group" :aria-label="t('learn-path.recognise.question')">
      <TwButton
        v-for="letter in LETTERS"
        :key="letter"
        size="lg"
        class="min-w-12"
        :disabled="state === 'right'"
        :data-testid="`letter-${letter}`"
        @click="pickLetter(letter)"
      >
        {{ t(`learn-path.letters.${letter}`) }}
      </TwButton>
    </div>
    <ExerciseFeedback :state="state" @next="emit('done')" />
  </div>
</template>
