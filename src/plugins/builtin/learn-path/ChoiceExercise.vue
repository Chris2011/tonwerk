<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { TwButton } from '@/shared/ui';
import ExerciseFeedback from './ExerciseFeedback.vue';
import type { AnswerEvent, ExerciseProps } from './types';
import { useAttempt } from './useAttempt';

/**
 * Built-in exercise type `choice`: a question and a few answers, one right. A wrong tap is greyed out and
 * another may be tried; the right one turns green and leads on. Data: `question`, `options`, `answer`,
 * optional `item` (what is practised, default: the answer).
 */
export interface Choice {
  question: string;
  options: string[];
  answer: string;
  item?: string;
}
const props = defineProps<ExerciseProps & { /** Said after a wrong answer. */ help?: string }>();
const emit = defineEmits<{ answer: [event: AnswerEvent]; done: [] }>();
const { t } = useI18n();
const choice = computed(() => props.exercise as unknown as Choice);
const { state, attempt } = useAttempt((event) => emit('answer', event));
const tried = shallowRef<string[]>([]);

/** The right answer green once found, wrong tries red. */
const LOOKS = { open: 'outline', tried: 'error', right: 'success' } as const;
const lookOf = (option: string) => {
  if (state.value === 'right' && option === choice.value.answer) {
    return LOOKS.right;
  }
  return tried.value.includes(option) ? LOOKS.tried : LOOKS.open;
};

/** Answered buttons keep their colour (a disabled button would turn grey), so they ignore further taps instead. */
const done = (option: string) => state.value === 'right' || tried.value.includes(option);
function pick(option: string): void {
  if (done(option)) {
    return;
  }
  tried.value = [...tried.value, option];
  attempt(choice.value.item ?? choice.value.answer, option === choice.value.answer);
}
</script>

<template>
  <div class="flex flex-col gap-5 text-center">
    <p class="grow-0 font-display text-2xl font-semibold">{{ t(choice.question) }}</p>
    <div class="flex flex-wrap justify-center gap-3" role="group" :aria-label="t(choice.question)">
      <TwButton
        v-for="option in choice.options"
        :key="option"
        size="lg"
        class="min-w-20"
        :variant="lookOf(option)"
        :aria-disabled="done(option)"
        :data-testid="`choice-${option}`"
        @click="pick(option)"
      >
        {{ t(option) }}
      </TwButton>
    </div>
    <ExerciseFeedback :state="state" :help="help" @next="emit('done')" />
  </div>
</template>
