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
import { usePlayedNotes } from './usePlayedNotes';
import { WaitMode } from './waitMode';

/**
 * Built-in exercise type `song`, with wait mode: a melody note by note – it moves on only when the right note
 * comes (screen keyboard, MIDI keyboard or microphone), however long that takes. Each note's first try counts
 * for repetition. Data: `title` (i18n key), `notes` (["E4", "E4", "F4" …]), optional `clef`, `keyboard`, `anyOctave`.
 */
interface Song {
  title: string;
  notes: string[];
  clef?: Clef;
  keyboard?: boolean;
  /** The notes count in any octave (singing). */
  anyOctave?: boolean;
  /** Sound of the reference tone: piano (default), guitar, ukulele, bass, banjo. */
  instrument?: Parameters<typeof playNotes>[3];
}
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const theory = props.ctx.services.get('theory');
const data = computed(() => props.exercise as unknown as Song);
const melody = computed(() => data.value.notes.map((n) => theory.parseNote(n) ?? 60));

const wait = new WaitMode(melody.value, data.value.anyOctave);
/** The note to play now; `notes.length` once the song is through (mirrors `wait`, for the template). */
const position = shallowRef(0);
const lastWrong = shallowRef(false);
/** The key just played wrong: red until the right note comes. */
const wrongKey = shallowRef<number | null>(null);
const finished = computed(() => position.value >= melody.value.length);
const target = computed(() => melody.value[Math.min(position.value, melody.value.length - 1)]!);

function played(midi: number): void {
  if (wait.done) {
    return;
  }
  const report = wait.play(midi);
  if (report) {
    emit('answer', { item: data.value.notes[report.index]!, correct: report.correct });
  }
  lastWrong.value = wait.position === position.value;
  wrongKey.value = lastWrong.value ? midi : null;
  position.value = wait.position;
}
const sources = usePlayedNotes(props.ctx, played);

const state = computed(() => {
  if (finished.value) {
    return 'right';
  }
  return lastWrong.value ? 'wrong' : 'none';
});
/** Keys from the lowest note's C to an octave above the highest's. */
const from = computed(() => Math.min(...melody.value) - (Math.min(...melody.value) % 12));
const to = computed(() => Math.max(from.value + 12, Math.max(...melody.value)));
const SOURCES = { idle: 'learn-path.play.mic', starting: 'learn-path.play.starting', on: 'learn-path.play.stopListening' } as const;
const MIDI = { idle: 'learn-path.play.midi', starting: 'learn-path.play.starting', on: 'learn-path.play.midiOn' } as const;
const NOTE_LOOKS = { done: 'text-success', now: 'bg-primary text-primary-content', next: 'opacity-60' } as const;
const lookOf = (index: number) => {
  if (index < position.value) {
    return NOTE_LOOKS.done;
  }
  return index === position.value ? NOTE_LOOKS.now : NOTE_LOOKS.next;
};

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
    <!-- Smaller than in other exercises: a song needs room for the melody and the keys. -->
    <p class="grow-0 text-center font-display text-xl font-semibold">{{ t(data.title) }}</p>
    <NoteStaff :midi="target" :clef="data.clef" :label="t('learn-path.song.staff')" compact @play="reference" />
    <!-- The whole melody by name; the note to play now is lit. -->
    <ol
      class="flex flex-wrap justify-center gap-0.5 text-sm font-medium"
      :aria-label="t('learn-path.song.melody')"
      data-testid="song-notes"
    >
      <li
        v-for="(note, index) in data.notes"
        :key="index"
        class="rounded px-1 py-0.5"
        :class="lookOf(index)"
        :data-now="index === position"
      >
        {{ t(`learn-path.letters.${note[0]}`) }}
      </li>
    </ol>
    <TwPianoKeyboard
      v-if="data.keyboard !== false"
      :label="t('learn-path.keys')"
      :from="from"
      :to="to"
      labels="c"
      :marked="finished ? [] : [target]"
      :wrong="wrongKey === null ? [] : [wrongKey]"
      @note-on="(key: number) => tap(key, played)"
    />
    <div class="flex flex-wrap justify-center gap-2">
      <TwButton size="sm" variant="outline" data-testid="play-reference" @click="reference"
        >🔊 {{ t('learn-path.play.reference') }}</TwButton
      >
      <TwButton size="sm" :disabled="sources.mic.value === 'starting'" data-testid="play-mic" @click="sources.toggleMic()">
        🎙️ {{ t(SOURCES[sources.mic.value]) }}
      </TwButton>
      <TwButton
        v-if="sources.midiSupported"
        size="sm"
        :disabled="sources.midi.value !== 'idle'"
        data-testid="play-midi"
        @click="sources.startMidi()"
      >
        🎹 {{ t(MIDI[sources.midi.value]) }}
      </TwButton>
    </div>
    <ExerciseFeedback :state="state" :hint="t('learn-path.song.hint')" @next="emit('done')" />
  </div>
</template>
