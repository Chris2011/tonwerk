<script setup lang="ts">
import { watchDebounced } from '@vueuse/core';
import { computed, onBeforeUnmount, shallowRef, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Lyric } from '@/plugin-api';
import { TwTextarea } from '@/shared/ui';
import type { Notes } from './staffEdit';
import { countPlaces, textToWords, wordsToText, type Words } from './words';

/** The words of a part in one field; they land under its notes as they are typed. */
const { notes, words, pro } = defineProps<{ notes: Notes; words: Words; pro: boolean }>();
const emit = defineEmits<{ write: [words: Lyric[]] }>();
const { t } = useI18n();
const id = useId();

const text = shallowRef(wordsToText(notes, words));
/** The text that was taken last, and how the song says it. */
let known = text.value;
let said = known;
let places = countPlaces(notes);
const rows = computed(() => Math.min(8, Math.max(3, text.value.split('\n').length)));
const left = computed(() => textToWords(notes, text.value).left);

function take(): void {
  known = text.value;
  const next = textToWords(notes, known).words;
  said = wordsToText(notes, next);
  emit('write', next);
}
const takeTyped = () => text.value !== known && take();
watchDebounced(text, takeTyped, { debounce: 400 });
onBeforeUnmount(takeTyped);
watch([() => notes, () => words], () => {
  const [now, before] = [wordsToText(notes, words), places];
  places = countPlaces(notes);
  if (text.value !== known) {
    return;
  }
  if (now !== said) {
    text.value = known = said = now;
  } else if (places > before && wordsToText(notes, textToWords(notes, known).words) !== now) {
    // a new note for a word that waited for one
    take();
  }
});
</script>

<template>
  <div class="space-y-1">
    <label :for="id" class="text-sm font-medium">{{ t('notation-editor.words.label') }}</label>
    <TwTextarea :id="id" v-model="text" :rows="rows" :aria-describedby="`${id}-help`" spellcheck="false" data-testid="staff-words" />
    <p v-if="left.length" role="status" class="text-sm font-medium" data-testid="staff-words-left">
      {{ t('notation-editor.words.left', { words: left.slice(0, 5).join(' ') + (left.length > 5 ? ' …' : '') }) }}
    </p>
    <p :id="`${id}-help`" class="text-sm opacity-70">
      {{ t('notation-editor.words.help') }} <template v-if="pro">{{ t('notation-editor.words.helpPro') }}</template>
    </p>
  </div>
</template>
