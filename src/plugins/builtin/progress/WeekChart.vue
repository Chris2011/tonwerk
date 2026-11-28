<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DayMinutes } from './week';

/**
 * Minutes practised on each of the last days: one series, one colour, the goal as a dashed line. Each bar says
 * its value on hover; a table carries the same for screen readers (the chart itself is hidden from them).
 */
const { days, goal } = defineProps<{ days: DayMinutes[]; goal: number }>();
const { t, d } = useI18n();

/** The top of the scale: the goal, or the best day if that was more. */
const top = computed(() => Math.max(goal, ...days.map((x) => x.minutes)));
const heightOf = (minutes: number) => `${(minutes / top.value) * 100}%`;
</script>

<template>
  <!-- A div, not a figure: daisyUI centres figures inside cards as flex boxes. -->
  <div class="w-full" data-testid="week-chart">
    <div class="relative mt-6 h-36" aria-hidden="true">
      <!-- The goal line, recessive; labelled at its right end. -->
      <div class="absolute inset-x-0 border-t-2 border-dashed border-base-content/30" :style="{ bottom: heightOf(goal) }">
        <span class="absolute -top-5 right-0 text-xs opacity-70">{{ t('progress.goalLine', { minutes: goal }) }}</span>
      </div>
      <div class="flex h-full items-end gap-2">
        <div
          v-for="day in days"
          :key="day.day"
          class="flex h-full flex-1 items-end"
          :title="`${d(day.date, { weekday: 'long' })}: ${t('progress.minutes', { minutes: day.minutes }, day.minutes)}`"
        >
          <div class="mx-auto w-full max-w-8 rounded-t bg-primary" :style="{ height: heightOf(day.minutes) }" :data-minutes="day.minutes" />
        </div>
      </div>
    </div>
    <div class="mt-1 flex gap-2 text-center text-xs opacity-70" aria-hidden="true">
      <span v-for="day in days" :key="day.day" class="flex-1">{{ d(day.date, { weekday: 'short' }) }}</span>
    </div>
    <table class="sr-only">
      <caption>
        {{
          t('progress.week')
        }}
      </caption>
      <tbody>
        <tr v-for="day in days" :key="day.day">
          <th scope="row">{{ d(day.date, { weekday: 'long' }) }}</th>
          <td>{{ t('progress.minutes', { minutes: day.minutes }, day.minutes) }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
