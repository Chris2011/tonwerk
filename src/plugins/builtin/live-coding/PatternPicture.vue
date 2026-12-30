<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { PARTS, type Line } from './program';

/** One bar of every line as blocks from left to right, high notes on top. Only a picture of the text beside it. */
const { lines, bar, at } = defineProps<{ lines: readonly Line[]; bar: number; at?: number }>();
const { t } = useI18n();

const rows = computed(() =>
  lines.map(({ part, pattern }) => {
    const hits = pattern(bar);
    const pitches = [...new Set(hits.map((h) => h.pitch))].sort((a, b) => b - a);
    const height = 100 / Math.max(1, pitches.length);
    return {
      part,
      icon: PARTS[part]!.icon,
      blocks: hits.map((h) => ({
        left: h.at,
        right: h.at + h.length,
        style: {
          left: `${h.at * 100}%`,
          width: `calc(${Math.min(h.length, 1 - h.at) * 100}% - 2px)`,
          top: `${pitches.indexOf(h.pitch) * height}%`,
          height: `calc(${height}% - 1px)`,
        },
      })),
    };
  }),
);
const sounds = ({ left, right }: { left: number; right: number }) => at !== undefined && at >= left && at < right;
</script>

<template>
  <ul class="space-y-2" aria-hidden="true" data-testid="live-picture">
    <li v-for="(row, i) in rows" :key="i" class="flex items-center gap-3">
      <span class="w-6 text-center" :title="t(`live-coding.parts.${row.part}`)">{{ row.icon }}</span>
      <div class="relative h-12 grow overflow-hidden rounded-lg bg-base-300">
        <span
          v-for="(block, j) in row.blocks"
          :key="j"
          class="absolute min-w-1 rounded-sm bg-primary"
          :class="sounds(block) ? '' : 'opacity-50'"
          :style="block.style"
        />
        <span v-if="at !== undefined" class="absolute inset-y-0 w-0.5 bg-base-content" :style="{ left: `${at * 100}%` }" />
      </div>
    </li>
  </ul>
</template>
