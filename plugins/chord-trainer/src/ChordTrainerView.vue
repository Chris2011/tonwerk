<script setup lang="ts">
import { useIntervalFn } from '@vueuse/core';
import { computed, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { persisted, showNote, type PluginContext } from '@/plugin-api';
import { TwAlert, TwButton, TwCard, TwPageHeader, TwSegmentedControl, TwSelect } from '@/shared/ui';
import { BEGINNER_CHORDS, CHALLENGE_SECONDS, createChangeCounter, nextChord } from './trainer';
import { useHeardChord } from './useHeardChord';

/**
 * The chord trainer (Riffwerk): play a chord it asks for, change between two chords as often as you can in a minute,
 * or strum freely and see which chord it hears. Listens with the microphone; the chord library's diagrams, if it is
 * there.
 */
const { ctx } = defineProps<{ ctx: PluginContext }>();
const { t } = useI18n();

type Mode = 'test' | 'change' | 'free';
const mode = ref<Mode>('test');
const modes = computed(() => (['test', 'change', 'free'] as const).map((value) => ({ value, label: t(`chord-trainer.mode.${value}`) })));

/** The chord library's diagrams – none when it is not installed or switched off. */
const shapes = (() => {
  try {
    return ctx.services.get('chordLibrary').shapes;
  } catch {
    return undefined;
  }
})();

// single chord test: the chord asked for, and how long it took
const goal = ref(nextChord(BEGINNER_CHORDS, undefined));
const askedAt = ref(performance.now());
const lastTime = shallowRef<number>();
const right = ref(0);
function ask(): void {
  goal.value = nextChord(BEGINNER_CHORDS, goal.value);
  askedAt.value = performance.now();
}

// the change challenge: two chords, a minute, the best per pair kept
const first = ref('G');
const second = ref('C');
const chordOptions = computed(() => BEGINNER_CHORDS.map((value) => ({ value, label: showNote(value) })));
const left = ref(0);
const changes = ref(0);
let counter = createChangeCounter(first.value, second.value);
const best = persisted<Record<string, number>>(ctx.storage, 'best', {}, (v) => (v && typeof v === 'object' ? v : {}));
const pair = computed(() => [first.value, second.value].sort().join('-'));
const timer = useIntervalFn(
  () => {
    left.value--;
    if (left.value <= 0) {
      timer.pause();
      best.value = { ...best.value, [pair.value]: Math.max(best.value[pair.value] ?? 0, changes.value) };
    }
  },
  1000,
  { immediate: false },
);
function startChallenge(): void {
  counter = createChangeCounter(first.value, second.value);
  changes.value = 0;
  left.value = CHALLENGE_SECONDS;
  timer.resume();
}

const listener = useHeardChord(ctx, (chord) => {
  if (mode.value === 'test' && chord === goal.value) {
    right.value++;
    lastTime.value = (performance.now() - askedAt.value) / 1000;
    ask();
  }
  if (mode.value === 'change' && timer.isActive.value) {
    changes.value = counter.push(chord);
  }
});
const listening = computed(() => listener.status.value === 'listening');
</script>

<template>
  <section class="max-w-3xl" data-testid="chord-trainer">
    <TwPageHeader :title="t('chord-trainer.page.title')" :subtitle="t('chord-trainer.page.subtitle')" />
    <div class="mb-4 flex flex-wrap items-center gap-3">
      <TwSegmentedControl v-model="mode" :options="modes" :label="t('chord-trainer.mode.label')" test-id-prefix="chord-trainer-mode" />
      <TwButton
        :variant="listening ? 'default' : 'primary'"
        data-testid="chord-trainer-listen"
        @click="listening ? listener.stop() : listener.start()"
      >
        {{ listening ? t('chord-trainer.page.stop') : t('chord-trainer.page.listen') }}
      </TwButton>
    </div>
    <TwAlert v-if="listener.error.value" tone="error" class="mb-4">{{ t('chord-trainer.page.noMicrophone') }}</TwAlert>
    <p class="mb-4 text-sm opacity-70" role="status" data-testid="chord-trainer-heard">
      {{
        listener.heard.value
          ? t('chord-trainer.page.heard', { chord: showNote(listener.heard.value) })
          : listening
            ? t('chord-trainer.page.listening')
            : ''
      }}
    </p>

    <TwCard v-if="mode === 'test'">
      <p class="font-display text-3xl font-semibold" data-testid="chord-trainer-goal">
        {{ t('chord-trainer.test.play', { chord: showNote(goal) }) }}
      </p>
      <component :is="shapes" v-if="shapes" :chord="goal" :limit="1" />
      <p class="text-sm" data-testid="chord-trainer-right">
        {{ t('chord-trainer.test.right', { count: right }) }}
        <span v-if="lastTime !== undefined">· {{ t('chord-trainer.test.time', { seconds: lastTime.toFixed(1) }) }}</span>
      </p>
      <TwButton size="sm" class="self-start" @click="ask">{{ t('chord-trainer.test.skip') }}</TwButton>
    </TwCard>

    <TwCard v-else-if="mode === 'change'">
      <div class="flex flex-wrap items-center gap-2">
        <TwSelect v-model="first" :options="chordOptions" :label="t('chord-trainer.change.first')" :disabled="timer.isActive.value" />
        <span aria-hidden="true">⇄</span>
        <TwSelect v-model="second" :options="chordOptions" :label="t('chord-trainer.change.second')" :disabled="timer.isActive.value" />
        <TwButton
          variant="primary"
          :disabled="timer.isActive.value || first === second"
          data-testid="chord-trainer-challenge"
          @click="startChallenge"
        >
          {{ t('chord-trainer.change.start', { seconds: CHALLENGE_SECONDS }) }}
        </TwButton>
      </div>
      <div v-if="shapes" class="flex flex-wrap gap-6">
        <component :is="shapes" :chord="first" :limit="1" />
        <component :is="shapes" :chord="second" :limit="1" />
      </div>
      <p class="text-lg tabular-nums" data-testid="chord-trainer-changes">
        {{ t('chord-trainer.change.count', { count: changes }) }}
        <span v-if="timer.isActive.value"> · {{ t('chord-trainer.change.left', { seconds: left }) }}</span>
      </p>
      <p class="text-sm opacity-70">{{ t('chord-trainer.change.best', { count: best[pair] ?? 0 }) }}</p>
    </TwCard>

    <TwCard v-else>
      <p class="font-display text-5xl font-semibold" data-testid="chord-trainer-free">{{ showNote(listener.heard.value ?? '–') }}</p>
      <component :is="shapes" v-if="shapes && listener.heard.value" :chord="listener.heard.value" :limit="1" />
      <p class="text-sm opacity-70">{{ t('chord-trainer.free.hint') }}</p>
    </TwCard>
  </section>
</template>
