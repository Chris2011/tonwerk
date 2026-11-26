<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import type { AnswerEvent, ExerciseProps } from './types';

/**
 * Built-in exercise type `choice`: a question and a few answers, one right. A wrong tap turns red and may be
 * tried again; the right one turns green and leads on. Data: `question`, `options`, `answer`, optional `item`.
 */
interface Choice {
  question: string;
  options: string[];
  answer: string;
  /** What is practised, for repetition (default: the answer). */
  item?: string;
}
const props = defineProps<ExerciseProps>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const choice = computed(() => props.exercise as unknown as Choice);

const wrong = shallowRef<string[]>([]);
const solved = shallowRef(false);
const LOOKS = { open: 'outline', wrong: 'default', right: 'success' } as const;
const lookOf = (option: string) => {
  if (solved.value && option === choice.value.answer) {
    return LOOKS.right;
  }
  return wrong.value.includes(option) ? LOOKS.wrong : LOOKS.open;
};

const FEEDBACK = {
  none: { key: '', tone: '' },
  wrong: { key: 'learn-path.choice.wrong', tone: 'text-warning' },
  right: { key: 'learn-path.choice.right', tone: 'text-success' },
} as const;
const feedback = computed(() => {
  if (solved.value) {
    return FEEDBACK.right;
  }
  return wrong.value.length ? FEEDBACK.wrong : FEEDBACK.none;
});

function pick(option: string): void {
  const correct = option === choice.value.answer;
  emit('answer', { item: choice.value.item ?? choice.value.answer, correct });
  if (correct) {
    solved.value = true;
  } else {
    wrong.value = [...wrong.value, option];
  }
}
</script>

<template>
  <div class="space-y-5 text-center">
    <p class="font-display text-2xl font-semibold">{{ t(choice.question) }}</p>
    <div class="flex flex-wrap justify-center gap-3" role="group" :aria-label="t(choice.question)">
      <TwButton
        v-for="option in choice.options"
        :key="option"
        size="lg"
        class="min-w-20"
        :variant="lookOf(option)"
        :disabled="solved || wrong.includes(option)"
        :data-testid="`choice-${option}`"
        @click="pick(option)"
      >
        {{ t(option) }}
      </TwButton>
    </div>
    <p class="min-h-7" :class="feedback.tone" aria-live="polite" data-testid="choice-feedback">{{ feedback.key && t(feedback.key) }}</p>
    <!-- Kept in place until it is needed, so nothing moves. -->
    <TwButton variant="primary" :class="{ invisible: !solved }" :disabled="!solved" data-testid="exercise-next" @click="emit('done')">
      {{ t('learn-path.next') }}
    </TwButton>
  </div>
</template>
