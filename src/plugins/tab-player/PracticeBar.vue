<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton, TwRange, TwToggle } from '@/shared/ui';
import { SPEED } from './practice';
import type { Practice } from './usePractice';

/** The practice tools under the play button: speed, loop, faster each pass, count-in, metronome click. */
const { practice } = defineProps<{ practice: Practice }>();
const { t } = useI18n();

const percent = computed({
  get: () => Math.round(practice.speed.value * 100),
  set: (value: number) => (practice.speed.value = value / 100),
});
const LOOP = {
  off: { variant: 'default', label: 'tab-player.practice.loop' },
  first: { variant: 'primary', label: 'tab-player.practice.tapFirst' },
  last: { variant: 'primary', label: 'tab-player.practice.tapLast' },
  on: { variant: 'primary', label: 'tab-player.practice.looping' },
} as const;
const loop = computed(() => LOOP[practice.loop.value]);
const countIn = computed({ get: () => practice.countIn.value, set: (on: boolean) => (practice.countIn.value = on) });
const metronome = computed({ get: () => practice.metronome.value, set: (on: boolean) => (practice.metronome.value = on) });
const faster = computed({ get: () => practice.faster.value, set: (on: boolean) => (practice.faster.value = on) });
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-5 gap-y-3" data-testid="practice">
    <div class="flex w-64 items-center gap-3">
      <span class="w-24 shrink-0 text-sm tabular-nums" data-testid="practice-speed">{{ t('tab-player.practice.speed', { percent }) }}</span>
      <TwRange
        v-model="percent"
        :min="SPEED.min * 100"
        :max="SPEED.max * 100"
        :step="SPEED.step * 100"
        :label="t('tab-player.practice.speedLabel')"
      />
    </div>
    <TwButton
      size="sm"
      class="w-64"
      :variant="loop.variant"
      :aria-pressed="practice.loop.value !== 'off'"
      data-testid="practice-loop"
      @click="practice.toggleLoop()"
    >
      🔁 {{ t(loop.label, { from: practice.bars.value?.[0], to: practice.bars.value?.[1] }) }}
    </TwButton>
    <TwToggle v-model="faster" :label="t('tab-player.practice.faster')" data-testid="practice-faster" />
    <TwToggle v-model="countIn" :label="t('tab-player.practice.countIn')" data-testid="practice-count-in" />
    <TwToggle v-model="metronome" :label="t('tab-player.practice.metronome')" data-testid="practice-metronome" />
  </div>
</template>
