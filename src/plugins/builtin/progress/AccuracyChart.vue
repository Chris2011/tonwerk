<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The share right at the first try, week by week: one series, one colour, on a scale of 0 to 100 %. Each bar says its
 * value on hover; a table carries the same for screen readers (the chart itself is hidden from them).
 */
const { weeks, label } = defineProps<{ weeks: readonly { monday: string; share: number | null }[]; label: string }>();
const { t, d } = useI18n();

const bars = computed(() =>
  weeks.map(({ monday, share }) => {
    const [y, m, day] = monday.split('-').map(Number);
    const percent = share === null ? null : Math.round(share * 100);
    return {
      monday,
      percent,
      date: d(new Date(y!, m! - 1, day!), { day: 'numeric', month: 'numeric' }),
      text: percent === null ? t('progress.accuracy.none') : t('progress.accuracy.percent', { percent }),
    };
  }),
);
</script>

<template>
  <!-- A div, not a figure: daisyUI centres figures inside cards as flex boxes. -->
  <div class="w-full" data-testid="accuracy-chart">
    <div class="relative mt-4 h-20 border-b border-base-content/30" aria-hidden="true">
      <div class="absolute inset-x-0 top-0 border-t border-base-content/15">
        <span class="absolute -top-5 right-0 text-xs opacity-70">{{ t('progress.accuracy.percent', { percent: 100 }) }}</span>
      </div>
      <div class="flex h-full items-end gap-2">
        <div
          v-for="bar in bars"
          :key="bar.monday"
          class="flex h-full flex-1 items-end"
          :title="`${t('progress.accuracy.week', { date: bar.date })}: ${bar.text}`"
        >
          <div
            class="mx-auto w-full max-w-8 rounded-t bg-primary"
            :style="{ height: `${bar.percent ?? 0}%` }"
            :data-percent="bar.percent ?? undefined"
          />
        </div>
      </div>
    </div>
    <div class="mt-1 flex gap-2 text-center text-xs opacity-70" aria-hidden="true">
      <span v-for="bar in bars" :key="bar.monday" class="flex-1">{{ bar.date }}</span>
    </div>
    <table class="sr-only">
      <caption>
        {{
          label
        }}
      </caption>
      <tbody>
        <tr v-for="bar in bars" :key="bar.monday">
          <th scope="row">{{ t('progress.accuracy.week', { date: bar.date }) }}</th>
          <td>{{ bar.text }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
