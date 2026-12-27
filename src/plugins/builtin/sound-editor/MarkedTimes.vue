<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwInput, TwToggle } from '@/shared/ui';
import type { Editor } from './editor';
import { formatTime, parseTime } from './time';

/** Pro mode: what is marked to the thousandth of a second, and whether cuts look for a zero crossing. */
const { editor } = defineProps<{ editor: Editor }>();
const { t } = useI18n();
const { marked, smooth, sound } = editor;
const rate = computed(() => sound.value?.sampleRate ?? 1);

/** What is being typed, until Enter or the next field. */
const typed = shallowRef<{ from?: string; to?: string }>({});
function set(end: 'from' | 'to'): void {
  const seconds = parseTime(typed.value[end] ?? '');
  // nonsense typed: back to what is marked
  typed.value = {};
  if (seconds !== undefined) {
    const at = seconds * rate.value;
    // a beginning behind the end, or the other way round: only this place
    editor.mark(end === 'from' ? at : Math.min(marked.value.from, at), end === 'to' ? at : Math.max(marked.value.to, at));
  }
}
</script>

<template>
  <div class="flex flex-wrap items-end gap-4">
    <label v-for="end in ['from', 'to'] as const" :key="end" class="w-28 space-y-1 text-sm">
      <span>{{ t(`sound-editor.${end}`) }}</span>
      <TwInput
        :model-value="typed[end] ?? formatTime(marked[end] / rate, 3)"
        inputmode="decimal"
        :data-testid="`sound-${end}`"
        @update:model-value="typed = { [end]: $event }"
        @change="set(end)"
      />
    </label>
    <TwToggle v-model="smooth" :label="t('sound-editor.smooth')" data-testid="sound-smooth" />
  </div>
</template>
