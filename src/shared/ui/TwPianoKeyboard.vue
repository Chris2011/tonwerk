<script setup lang="ts">
import { computed, inject, useTemplateRef, watch } from 'vue';
import TwButton from './TwButton.vue';
import { BLACK_WIDTH, NOTE_TEXT, pianoKeys } from './pianoKeys';

/**
 * On-screen piano keyboard: every key is a real button (touch with several fingers, mouse, keyboard with
 * Space/Enter). It only reports presses – what sounds is up to the caller. `pressed` lights keys that sound,
 * `marked` keys to play (e.g. the next note of a lesson). On touch screens a white key is at least 36 px wide – an octave
 * fits a phone –, more keys are swiped sideways; a marked key out of sight comes into view.
 */
const {
  from = 60,
  to = 72,
  pressed = [],
  marked = [],
  right = [],
  wrong = [],
  fingers = {},
  labels = 'c',
  label,
} = defineProps<{
  /** Lowest and highest MIDI note. */
  from?: number;
  to?: number;
  pressed?: readonly number[];
  marked?: readonly number[];
  /** Answers: keys shown green (right) or red (wrong), over every other state. */
  right?: readonly number[];
  wrong?: readonly number[];
  /** Finger numbers shown on keys (piano: 1 = thumb … 5 = little finger), by MIDI note. */
  fingers?: Readonly<Record<number, number>>;
  /** Note names on the keys: none, only the Cs, or every white key. */
  labels?: 'none' | 'c' | 'white';
  /** Accessible name of the keyboard. */
  label: string;
}>();
const emit = defineEmits<{ noteOn: [midi: number]; noteOff: [midi: number] }>();

const noteText = inject(NOTE_TEXT, (name) => name);
const layout = computed(() => pianoKeys(from, to));
const width = (x: number) => `${(x / layout.value.whiteCount) * 100}%`;

/** Look per colour and state, full class names. Idle keys are ivory and ebony in both themes, like a piano, with thin
 * black lines between the white keys; a key to play is blue, a pressed one the primary colour, answers green or red. */
const LOOKS = {
  'white-idle': 'bg-ivory text-ebony',
  'white-marked': 'bg-info text-info-content',
  'white-pressed': 'bg-primary text-primary-content',
  'white-right': 'bg-success text-success-content',
  'white-wrong': 'bg-error text-error-content',
  'black-idle': 'bg-ebony text-ivory',
  'black-marked': 'bg-info text-info-content',
  'black-pressed': 'bg-primary text-primary-content',
  'black-right': 'bg-success text-success-content',
  'black-wrong': 'bg-error text-error-content',
} as const;
/** Shape and stacking per kind of key; widths in white-key units. */
const KINDS = { white: { class: 'h-full', width: 1 }, black: { class: 'z-10 h-[60%]', width: BLACK_WIDTH } } as const;
const stateOf = (midi: number) => {
  if (wrong.includes(midi)) {
    return 'wrong';
  }
  if (right.includes(midi)) {
    return 'right';
  }
  if (pressed.includes(midi)) {
    return 'pressed';
  }
  return marked.includes(midi) ? 'marked' : 'idle';
};
const look = (midi: number, kind: 'white' | 'black') => LOOKS[`${kind}-${stateOf(midi)}`];
// Names only ever on white keys (black keys are too narrow).
const LABELS = {
  none: () => false,
  c: (name: string) => /^C\d/.test(name),
  white: (name: string) => !name.includes('#'),
} as const;

const root = useTemplateRef<HTMLElement>('root');
watch(
  [() => marked[0], root] as const,
  ([midi, box]) => {
    const key = layout.value.keys.find((k) => k.midi === midi);
    if (!box || !key || box.scrollWidth <= box.clientWidth) {
      return;
    }
    const unit = box.scrollWidth / layout.value.whiteCount;
    const left = key.x * unit;
    if (left < box.scrollLeft || left + unit > box.scrollLeft + box.clientWidth) {
      box.scrollTo({ left: left + unit / 2 - box.clientWidth / 2, behavior: 'smooth' });
    }
  },
  { flush: 'post' },
);

const down = new Set<number>();
function press(midi: number): void {
  if (!down.has(midi)) {
    down.add(midi);
    emit('noteOn', midi);
  }
}
function release(midi: number): void {
  if (down.delete(midi)) {
    emit('noteOff', midi);
  }
}
/** Space and Enter play the focused key, like a tap. */
const isPlayKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter';
function keyDown(event: KeyboardEvent, midi: number): void {
  if (isPlayKey(event) && !event.repeat) {
    event.preventDefault();
    press(midi);
  }
}
function keyUp(event: KeyboardEvent, midi: number): void {
  if (isPlayKey(event)) {
    release(midi);
  }
}
</script>

<template>
  <div
    ref="root"
    role="group"
    :aria-label="label"
    class="h-40 w-full touch-pan-x overflow-x-auto overflow-y-hidden select-none"
    data-testid="piano"
  >
    <div class="relative h-full pointer-coarse:min-w-(--keys)" :style="{ '--keys': `${layout.whiteCount * 2.25}rem` }">
      <TwButton
        v-for="key in layout.keys"
        :key="key.midi"
        variant="bare"
        class="absolute top-0 flex flex-col items-center justify-end gap-1 rounded-b-md border border-ebony/80 pb-2 text-xs font-medium transition-colors"
        :class="[look(key.midi, key.kind), KINDS[key.kind].class]"
        :style="{ left: width(key.x), width: width(KINDS[key.kind].width) }"
        :aria-label="noteText(key.name)"
        :aria-pressed="pressed.includes(key.midi)"
        :data-midi="key.midi"
        @pointerdown.prevent="press(key.midi)"
        @pointerup="release(key.midi)"
        @pointerleave="release(key.midi)"
        @pointercancel="release(key.midi)"
        @keydown="(e: KeyboardEvent) => keyDown(e, key.midi)"
        @keyup="(e: KeyboardEvent) => keyUp(e, key.midi)"
      >
        <span
          v-if="fingers[key.midi]"
          class="grid size-5 place-items-center rounded-full bg-ebony text-ivory text-xs font-bold"
          aria-hidden="true"
          :data-finger="fingers[key.midi]"
          >{{ fingers[key.midi] }}</span
        >
        <span v-if="LABELS[labels](key.name)" aria-hidden="true">{{ noteText(key.name) }}</span>
      </TwButton>
    </div>
  </div>
</template>
