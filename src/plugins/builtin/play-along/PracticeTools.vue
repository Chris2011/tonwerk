<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwRange } from '@/shared/ui';
import { SPEED, type Practice } from './practice';

/** The practice tools of a run: its speed. Kept per song by the view. */
const practice = defineModel<Practice>({ required: true });
const { t } = useI18n();
const percent = computed({
  get: () => Math.round(practice.value.speed * 100),
  set: (value: number) => (practice.value = { ...practice.value, speed: value / 100 }),
});
</script>

<template>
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
</template>
