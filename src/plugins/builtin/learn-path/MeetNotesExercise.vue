<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PluginContext } from '@/plugin-api';
import { TwButton, TwPianoKeyboard } from '@/shared/ui';
import NoteStaff from './NoteStaff.vue';
import { letterOf, type Clef } from './staff';
import { playNotes, preloadNotes } from './tone';
import type { Exercise } from './types';

/**
 * Built-in exercise type `meet-notes`: new notes shown before they are asked – on the staff, by name, on the keys, to
 * hear. Nothing to get wrong, on at any time. Data: `notes` (["C4", "D4"]), optional `clef`, `keyboard` (false: no
 * screen keyboard), `instrument`, `captions` (an i18n key per note, e.g. "A string, open").
 */
interface MeetNotes {
  notes: string[];
  clef?: Clef;
  keyboard?: boolean;
  instrument?: Parameters<typeof playNotes>[3];
  captions?: string[];
}
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ done: [] }>();
const { t } = useI18n();
const theory = props.ctx.services.get('theory');
const { engine } = props.ctx.services.get('audio');
const data = computed(() => props.exercise as unknown as MeetNotes);
const notes = computed(() => data.value.notes.map((note) => theory.parseNote(note) ?? 60));
const index = shallowRef(0);
const midi = computed(() => notes.value[index.value]!);
const nameOf = (note: number) => t(`learn-path.letters.${letterOf(note)}`);
const from = computed(() => Math.min(...notes.value) - (Math.min(...notes.value) % 12));

const play = (note: number) => playNotes(props.ctx, [note], undefined, data.value.instrument);
function show(next: number): void {
  index.value = next;
  play(midi.value);
}
/** Every key sounds; one of the new notes is shown too. */
function tap(key: number): void {
  const found = notes.value.indexOf(key);
  if (found < 0) {
    play(key);
  } else {
    show(found);
  }
}
preloadNotes(props.ctx, notes.value, data.value.instrument);
// The player came here by a click, so sound may start; a browser that still refuses waits for a tap.
onMounted(() => engine.running && play(midi.value));
</script>

<template>
  <div class="flex flex-col gap-4" data-testid="meet-notes">
    <p class="grow-0 text-center font-display text-2xl font-semibold">{{ t('learn-path.meet.title') }}</p>
    <NoteStaff :midi="midi" :clef="data.clef" :label="t('learn-path.meet.staff', { name: nameOf(midi) })" compact @play="play(midi)" />
    <div class="text-center" aria-live="polite">
      <p class="font-display text-4xl font-semibold text-primary" data-testid="meet-name">{{ nameOf(midi) }}</p>
      <p v-if="data.captions" class="text-lg" data-testid="meet-caption">{{ t(data.captions[index]!) }}</p>
    </div>
    <TwPianoKeyboard
      v-if="data.keyboard !== false"
      :label="t('learn-path.keys')"
      :from="from"
      :to="from + 12"
      labels="white"
      :marked="[midi]"
      @note-on="tap"
    />
    <div class="flex flex-wrap justify-center gap-2" role="group" :aria-label="t('learn-path.meet.title')">
      <TwButton
        v-for="(note, i) in notes"
        :key="note"
        class="min-w-12"
        :variant="i === index ? 'primary' : 'outline'"
        :aria-pressed="i === index"
        :data-testid="`meet-${data.notes[i]}`"
        @click="show(i)"
      >
        {{ nameOf(note) }}
      </TwButton>
    </div>
    <p class="grow-0 text-center text-sm opacity-70">{{ t('learn-path.meet.hint') }}</p>
    <TwButton variant="primary" class="mt-auto self-center" data-testid="exercise-next" @click="emit('done')">{{
      t('learn-path.next')
    }}</TwButton>
  </div>
</template>
