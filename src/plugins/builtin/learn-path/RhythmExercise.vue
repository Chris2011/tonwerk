<script setup lang="ts">
import { onKeyStroke, tryOnScopeDispose, useTimeoutFn } from '@vueuse/core';
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { AppError, type Disposable, type PluginContext } from '@/plugin-api';
import { TwButton } from '@/shared/ui';
import ExerciseFeedback from './ExerciseFeedback.vue';
import { judgeTaps, TAP_TOLERANCE } from './rhythm';
import { click } from './tone';
import type { AnswerEvent, Exercise } from './types';
import { useAttempt } from './useAttempt';

/**
 * Built-in exercise type `rhythm`: one bar is counted in with clicks, then the player taps the pattern during
 * the next bar (button or Space). Judged on the audio clock. Data: `beats` (where the notes fall, in beats from
 * the start of the bar, e.g. [0, 1, 2, 2.5, 3]), optional `bpm` (80), `beatsPerBar` (4), `prompt` (the task)
 * and `microphone` (strummed or struck on the real instrument too: every onset is a tap).
 */
interface Rhythm {
  beats: number[];
  /** i18n key of the task of the package ("Tap the bass drum: beats 1 and 3"), instead of the general question. */
  prompt?: string;
  bpm?: number;
  beatsPerBar?: number;
  microphone?: boolean;
}
const props = defineProps<{ ctx: PluginContext; exercise: Exercise }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const { engine } = props.ctx.services.get('audio');
const data = computed(() => props.exercise as unknown as Rhythm);
const bpm = computed(() => data.value.bpm ?? 80);
const perBar = computed(() => data.value.beatsPerBar ?? 4);
const beat = computed(() => 60 / bpm.value);
const item = computed(() => `rhythm:${data.value.beats.join(',')}`);
const { state, attempt } = useAttempt((event) => emit('answer', event));

const phase = shallowRef<'idle' | 'countIn' | 'tap' | 'judged'>('idle');
const hits = shallowRef<boolean[]>([]);
let barStart = 0;
let taps: number[] = [];
/** When tapping opens and when the bar is judged, in ms from the start (set by `run`). */
const tapDelay = shallowRef(0);
const judgeDelay = shallowRef(0);

/** The microphone, once switched on: every sound that sets in is a tap. */
const mic = shallowRef<'idle' | 'starting' | 'on'>('idle');
const micError = shallowRef<AppError>();
let open: Disposable[] = [];
/** An onset is known a little after it sounded: the bar is judged this much later (s). */
const ONSET_WAIT = 0.3;
function stopMic(): void {
  open.forEach((d) => d.dispose());
  open = [];
  mic.value = 'idle';
}
async function startMic(): Promise<void> {
  const { input, latency } = props.ctx.services.get('input');
  mic.value = 'starting';
  micError.value = undefined;
  try {
    await engine.resume();
    const handle = await input.acquire();
    open.push(handle);
    const { context } = engine;
    const late = () => (latency.ms() ?? (context.outputLatency || context.baseLatency || 0) * 1000) / 1000;
    open.push(
      await props.ctx.services.get('analysis').onsets.listen(handle.source, ({ time }) => {
        const at = time - late();
        if (at >= barStart - TAP_TOLERANCE && at <= barStart + perBar.value * beat.value) {
          taps.push(at);
        }
      }),
    );
    mic.value = 'on';
  } catch (e) {
    stopMic();
    micError.value = e instanceof AppError ? e : new AppError('input.failed', String(e), { detail: String(e) });
  }
}
tryOnScopeDispose(stopMic);
const MIC = { idle: 'learn-path.play.mic', starting: 'learn-path.play.starting', on: 'learn-path.play.stopListening' } as const;

const { start: judgeLater } = useTimeoutFn(
  () => {
    const notes = data.value.beats.map((b) => barStart + b * beat.value);
    const result = judgeTaps(notes, taps);
    hits.value = result.hits;
    phase.value = 'judged';
    attempt(item.value, result.correct);
  },
  judgeDelay,
  { immediate: false },
);
const { start: tapLater } = useTimeoutFn(() => (phase.value = 'tap'), tapDelay, { immediate: false });

async function run(): Promise<void> {
  await engine.resume();
  const now = engine.context.currentTime + 0.2;
  barStart = now + perBar.value * beat.value;
  taps = [];
  hits.value = [];
  // Count-in bar and the bar to tap in, both clicked, the first beat of each bar higher – with the microphone only the
  // count-in: it would hear the clicks as taps.
  for (let i = 0; i < perBar.value * (mic.value === 'on' ? 1 : 2); i++) {
    click(engine, now + i * beat.value, i % perBar.value === 0);
  }
  phase.value = 'countIn';
  tapDelay.value = Math.max(0, (barStart - engine.context.currentTime - TAP_TOLERANCE) * 1000);
  judgeDelay.value =
    (barStart - engine.context.currentTime + perBar.value * beat.value + (mic.value === 'on' ? ONSET_WAIT : TAP_TOLERANCE)) * 1000;
  tapLater();
  judgeLater();
}

/** A tap at the time it was heard: the clicks reach the ear a little after the audio clock. */
function tap(): void {
  if (phase.value === 'tap') {
    const ctx = engine.context;
    taps.push(ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0));
  }
}
onKeyStroke(' ', (event) => {
  event.preventDefault();
  tap();
});

const NOTE_LOOKS = { open: 'bg-base-content', hit: 'bg-success', miss: 'bg-error' } as const;
const lookOf = (index: number) => {
  if (phase.value !== 'judged') {
    return NOTE_LOOKS.open;
  }
  return hits.value[index] ? NOTE_LOOKS.hit : NOTE_LOOKS.miss;
};
const HINTS = {
  idle: 'learn-path.rhythm.idle',
  countIn: 'learn-path.rhythm.countIn',
  tap: 'learn-path.rhythm.tap',
  judged: 'learn-path.rhythm.again',
} as const;
</script>

<template>
  <div class="flex flex-col gap-5 text-center">
    <p class="grow-0 font-display text-2xl font-semibold">{{ t(data.prompt ?? 'learn-path.rhythm.question') }}</p>
    <!-- The bar as a line: a mark per beat, a dot per note to tap. -->
    <div
      class="relative mx-auto h-10 w-full max-w-md"
      role="img"
      :aria-label="t('learn-path.rhythm.pattern', { count: data.beats.length })"
      data-testid="rhythm-pattern"
    >
      <span
        v-for="b in perBar"
        :key="`beat-${b}`"
        class="absolute top-2 h-6 w-px bg-base-content/30"
        :style="{ left: `${((b - 1) / perBar) * 100}%` }"
      />
      <span
        v-for="(note, index) in data.beats"
        :key="index"
        class="absolute top-3 size-4 rounded-full"
        :class="lookOf(index)"
        :style="{ left: `calc(${(note / perBar) * 100}% - 0.5rem + 0.5px)` }"
        :data-hit="phase === 'judged' ? hits[index] : undefined"
      />
    </div>
    <div class="flex flex-wrap justify-center gap-3">
      <TwButton :disabled="phase === 'countIn' || phase === 'tap' || state === 'right'" data-testid="rhythm-start" @click="run">
        {{ t('learn-path.rhythm.start', { bpm }) }}
      </TwButton>
      <TwButton variant="primary" size="lg" class="min-w-32" data-testid="rhythm-tap" @pointerdown="tap">{{
        t('learn-path.rhythm.tapButton')
      }}</TwButton>
      <TwButton
        v-if="data.microphone"
        :disabled="mic === 'starting' || phase === 'countIn' || phase === 'tap'"
        data-testid="rhythm-mic"
        @click="mic === 'on' ? stopMic() : startMic()"
        >🎙️ {{ t(MIC[mic]) }}</TwButton
      >
    </div>
    <ExerciseFeedback
      :state="state"
      :hint="micError ? t(`errors.${micError.code}`, micError.params ?? {}) : t(HINTS[phase])"
      @next="emit('done')"
    />
  </div>
</template>
