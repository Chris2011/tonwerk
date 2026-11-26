import { shallowRef } from 'vue';
import type { AnswerEvent } from './types';

/**
 * The tries at one exercise: every try is reported (`answer`, for repetition), the state shows the last one,
 * and once it is right it stays right. Shared by all exercise types.
 */
export function useAttempt(report: (event: AnswerEvent) => void) {
  const state = shallowRef<'none' | 'wrong' | 'right'>('none');
  function attempt(item: string, correct: boolean): void {
    if (state.value === 'right') {
      return;
    }
    report({ item, correct });
    state.value = correct ? 'right' : 'wrong';
  }
  return { state, attempt };
}
