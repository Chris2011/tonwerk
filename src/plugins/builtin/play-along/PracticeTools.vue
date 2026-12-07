<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwRange, TwSegmentedControl, TwSelect, TwToggle } from '@/shared/ui';
import { LEVELS, type Level } from './engine/arrangement';
import { SPEED, type Practice } from './practice';

/**
 * The practice tools of a run: the arrangement level, its speed, a loop over bars, count-in, metronome and the wait
 * mode. Kept per song by the view.
 */
const { bars, clicks } = defineProps<{
  /** How many bars the song has. */
  bars: number;
  /** Count-in and metronome come from the backing: off without it (and in the wait mode, which plays none). */
  clicks: boolean;
}>();
const practice = defineModel<Practice>({ required: true });
const { t } = useI18n();
const percent = computed({
  get: () => Math.round(practice.value.speed * 100),
  set: (value: number) => (practice.value = { ...practice.value, speed: value / 100 }),
});
const loop = computed(() => practice.value.loop);
const setLoop = (change: Partial<Practice['loop']>) => (practice.value = { ...practice.value, loop: { ...loop.value, ...change } });
const looping = computed({ get: () => loop.value.on, set: (on: boolean) => setLoop({ on }) });
// the range stays a range: moving one end past the other takes it along
const from = computed({
  get: () => String(loop.value.from),
  set: (bar: string) => setLoop({ from: Number(bar), to: Math.max(Number(bar), loop.value.to) }),
});
const to = computed({
  get: () => String(loop.value.to),
  set: (bar: string) => setLoop({ to: Number(bar), from: Math.min(Number(bar), loop.value.from) }),
});
const countIn = computed({
  get: () => practice.value.countIn,
  set: (on: boolean) => (practice.value = { ...practice.value, countIn: on }),
});
const metronome = computed({
  get: () => practice.value.metronome,
  set: (on: boolean) => (practice.value = { ...practice.value, metronome: on }),
});
const wait = computed({
  get: () => practice.value.wait,
  set: (on: boolean) => (practice.value = { ...practice.value, wait: on }),
});
const level = computed({
  get: () => String(practice.value.level),
  set: (value: string) => (practice.value = { ...practice.value, level: Number(value) as Level }),
});
const levels = computed(() =>
  LEVELS.map((value) => ({ value: String(value), label: String(value), title: t(`play-along.practice.levels.${value}`) })),
);
const options = computed(() => Array.from({ length: bars }, (_, bar) => ({ value: String(bar), label: String(bar + 1) })));
</script>

<template>
  <TwSegmentedControl v-model="level" :options="levels" :label="t('play-along.practice.level')" test-id-prefix="play-along-level" />
  <div class="flex w-64 items-center gap-3" data-testid="play-along-practice">
    <span class="w-24 shrink-0 text-sm tabular-nums" data-testid="play-along-speed">{{ t('play-along.practice.speed', { percent }) }}</span>
    <TwRange
      v-model="percent"
      :min="SPEED.min * 100"
      :max="SPEED.max * 100"
      :step="SPEED.step * 100"
      :label="t('play-along.practice.speedLabel')"
    />
  </div>
  <div class="flex items-center gap-2" data-testid="play-along-loop">
    <TwToggle v-model="looping" :label="t('play-along.practice.loop')" data-testid="play-along-loop-on" />
    <TwSelect v-model="from" size="sm" :options="options" :label="t('play-along.practice.from')" data-testid="play-along-loop-from" />
    <span class="text-sm">–</span>
    <TwSelect v-model="to" size="sm" :options="options" :label="t('play-along.practice.to')" data-testid="play-along-loop-to" />
  </div>
  <TwToggle v-model="wait" :label="t('play-along.practice.wait')" data-testid="play-along-wait" />
  <TwToggle v-model="countIn" :disabled="!clicks || wait" :label="t('play-along.practice.countIn')" data-testid="play-along-count-in" />
  <TwToggle
    v-model="metronome"
    :disabled="!clicks || wait"
    :label="t('play-along.practice.metronome')"
    data-testid="play-along-metronome"
  />
</template>
