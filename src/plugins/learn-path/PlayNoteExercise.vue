<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPianoKeyboard } from '@/shared/ui';
import ExerciseFeedback from './ExerciseFeedback.vue';
import NoteStaff from './NoteStaff.vue';
import type { Clef } from './staff';
import type { AnswerEvent, Exercise } from './types';
import { playNotes, preloadNotes } from './tone';
import { useAttempt } from './useAttempt';
import { usePlayedNotes } from './usePlayedNotes';

/**
 * Built-in exercise type `play-note`: a note on the staff, played on the real instrument – heard through the
 * microphone, a MIDI keyboard or tapped on the screen keyboard. Data: `note` ("G4"), optional `clef`,
 * optional `keyboard` (false hides the screen keyboard, e.g. for guitar), optional `hint` (an i18n key of the
 * package, e.g. "A string, open").
 */
interface PlayNote {
  note: string;
  clef?: Clef;
  keyboard?: boolean;
  hint?: string;
}
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const theory = props.ctx.services.get('theory');
const data = computed(() => props.exercise as unknown as PlayNote);
const target = computed(() => theory.parseNote(data.value.note) ?? 60);
const { state, attempt } = useAttempt((event) => emit('answer', event));
const played = (midi: number) => attempt(data.value.note, midi === target.value);
const sources = usePlayedNotes(props.ctx, played);

const from = computed(() => target.value - (target.value % 12));
const SOURCE_LABELS = {
  idle: 'learn-path.play.mic',
  starting: 'learn-path.play.starting',
  on: 'learn-path.play.listening',
} as const;
const MIDI_LABELS = { idle: 'learn-path.play.midi', starting: 'learn-path.play.starting', on: 'learn-path.play.midiOn' } as const;
const hint = computed(() =>
  sources.error.value ? t(`errors.${sources.error.value.code}`, sources.error.value.params ?? {}) : t('learn-path.play.hint'),
);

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
  <div class="flex flex-col gap-4">
    <p class="grow-0 text-center font-display text-2xl font-semibold">{{ t('learn-path.play.question') }}</p>
    <p v-if="data.hint" class="grow-0 text-center text-lg" data-testid="play-hint">{{ t(data.hint) }}</p>
    <NoteStaff :midi="target" :clef="data.clef" :label="t('learn-path.play.staff')" />
    <TwPianoKeyboard
      v-if="data.keyboard !== false"
      :label="t('learn-path.keys')"
      :from="from"
      :to="from + 12"
      labels="c"
      :marked="state === 'right' ? [target] : []"
      @note-on="(key: number) => tap(key, played)"
    />
    <div class="flex flex-wrap justify-center gap-2">
      <TwButton size="sm" :disabled="sources.mic.value !== 'idle'" data-testid="play-mic" @click="sources.startMic()">
        🎙️ {{ t(SOURCE_LABELS[sources.mic.value]) }}
      </TwButton>
      <TwButton
        v-if="sources.midiSupported"
        size="sm"
        :disabled="sources.midi.value !== 'idle'"
        data-testid="play-midi"
        @click="sources.startMidi()"
      >
        🎹 {{ t(MIDI_LABELS[sources.midi.value]) }}
      </TwButton>
    </div>
    <ExerciseFeedback :state="state" :hint="hint" @next="emit('done')" />
  </div>
</template>
