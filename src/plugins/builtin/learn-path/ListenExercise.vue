<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import ChoiceExercise from './ChoiceExercise.vue';
import { playGroups, preloadNotes } from './tone';
import type { AnswerEvent, Exercise } from './types';

/**
 * Built-in exercise type `listen`: Tonwerk plays something, then a choice. Higher or lower, an interval, major
 * or minor – all just data. Data: `play` (groups played one after the other; a group of several notes is a
 * chord: `[["C4"], ["G4"]]`), optional `instrument` ("piano", "guitar", "ukulele", "bass", "banjo"), plus the `choice` fields `question`, `options`, `answer`, `item`.
 */
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const theory = props.ctx.services.get('theory');
const { engine } = props.ctx.services.get('audio');
const groups = computed(() =>
  (props.exercise.play as string[][]).map((group) => group.map((note) => theory.parseNote(note)).filter((m) => m !== undefined)),
);
const instrument = computed(() => (props.exercise.instrument as Parameters<typeof playGroups>[2]) ?? 'piano');
const playing = shallowRef(false);
preloadNotes(props.ctx, groups.value.flat(), instrument.value);

async function play(): Promise<void> {
  playing.value = true;
  await playGroups(props.ctx, groups.value, instrument.value);
  playing.value = false;
}
// The player came here by a click, so sound may start; a browser that still refuses waits for the button.
onMounted(() => engine.running && void play());
const PLAY_LABELS = { true: 'learn-path.listen.playing', false: 'learn-path.listen.play' } as const;
</script>

<template>
  <div class="flex flex-col gap-5">
    <div class="text-center">
      <TwButton variant="outline" :disabled="playing" data-testid="listen-play" @click="play"
        >🔊 {{ t(PLAY_LABELS[`${playing}`]) }}</TwButton
      >
    </div>
    <ChoiceExercise
      class="flex-1"
      :exercise="exercise"
      :help="t('learn-path.listen.again')"
      @answer="(event) => emit('answer', event)"
      @done="emit('done')"
    />
  </div>
</template>
