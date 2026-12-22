<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPianoKeyboard } from '@/shared/ui';
import ExerciseFeedback from './ExerciseFeedback.vue';
import NoteStaff from './NoteStaff.vue';
import type { Clef } from './staff';
import type { AnswerEvent, Exercise } from './types';
import { GROUP_GAP, playNotes, preloadNotes } from './tone';
import { useAttempt } from './useAttempt';
import { useNoteHint } from './useNoteHint';
import { usePlayedNotes } from './usePlayedNotes';

/**
 * Built-in exercise type `play-note`: a note on the staff, played on the real instrument – heard through the
 * microphone, a MIDI keyboard or tapped on the screen keyboard. Data: `note` ("G4"), optional `clef`,
 * optional `keyboard` (false hides the screen keyboard, e.g. for guitar), optional `anyOctave` (singing), optional
 * `hint` (an i18n key of the package, e.g. "A string, open").
 */
interface PlayNote {
  note: string;
  clef?: Clef;
  keyboard?: boolean;
  /** The note counts in any octave (singing). */
  anyOctave?: boolean;
  /** Sound of the reference tone: piano (default), guitar, ukulele, bass, banjo. */
  instrument?: Parameters<typeof playNotes>[3];
  hint?: string;
}
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const theory = props.ctx.services.get('theory');
const data = computed(() => props.exercise as unknown as PlayNote);
const target = computed(() => theory.parseNote(data.value.note) ?? 60);
const { state, attempt } = useAttempt((event) => emit('answer', event));
const { missed, help, revealed } = useNoteHint(() => target.value, data.value.anyOctave);
/** Notes played wrong turn red on the keys, the right one green. */
const wrongKeys = shallowRef<number[]>([]);
function played(midi: number): void {
  const right = data.value.anyOctave ? (midi - target.value + 1200) % 12 === 0 : midi === target.value;
  if (!right && state.value !== 'right') {
    missed(midi);
    wrongKeys.value = [...wrongKeys.value, midi];
  }
  attempt(data.value.note, right);
}
const sources = usePlayedNotes(props.ctx, played);

const from = computed(() => target.value - (target.value % 12));
const SOURCE_LABELS = {
  idle: 'learn-path.play.mic',
  starting: 'learn-path.play.starting',
  on: 'learn-path.play.stopListening',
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

/** The note to play, to hear first: on the lesson's instrument (the piano unless the data says otherwise). */
function reference(): void {
  playNotes(props.ctx, [target.value], undefined, data.value.instrument ?? 'piano');
  sources.mute(GROUP_GAP + 0.6);
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="grow-0 text-center font-display text-2xl font-semibold">{{ t('learn-path.play.question') }}</p>
    <p v-if="data.hint" class="grow-0 text-center text-lg" data-testid="play-hint">{{ t(data.hint) }}</p>
    <NoteStaff :midi="target" :clef="data.clef" :label="t('learn-path.play.staff')" @play="reference" />
    <TwPianoKeyboard
      v-if="data.keyboard !== false"
      :label="t('learn-path.keys')"
      :from="from"
      :to="from + 12"
      labels="c"
      :marked="revealed ? [target] : []"
      :right="state === 'right' ? [target] : []"
      :wrong="wrongKeys"
      @note-on="(key: number) => tap(key, played)"
    />
    <div class="flex flex-wrap justify-center gap-2">
      <TwButton size="sm" variant="outline" data-testid="play-reference" @click="reference"
        >🔊 {{ t('learn-path.play.reference') }}</TwButton
      >
      <TwButton size="sm" :disabled="sources.mic.value === 'starting'" data-testid="play-mic" @click="sources.toggleMic()">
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
    <ExerciseFeedback :state="state" :hint="hint" :help="help" @next="emit('done')" />
  </div>
</template>
