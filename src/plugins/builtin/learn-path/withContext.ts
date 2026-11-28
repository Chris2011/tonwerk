import { defineComponent, h, type Component, type PropType } from 'vue';
import type { PluginContext } from '@/plugin-api';
import type { AnswerEvent, Exercise } from './types';

/**
 * An exercise component that needs services (theory, audio, input) gets the plugin context bound here, so the
 * player can treat every exercise type alike: `exercise` in, `answer` and `done` out.
 */
export function withContext(component: Component, ctx: PluginContext): Component {
  return defineComponent({
    props: { exercise: { type: Object as PropType<Exercise>, required: true } },
    emits: { answer: (_event: AnswerEvent) => true, done: () => true },
    setup:
      (props, { emit }) =>
      () =>
        h(component, {
          ctx,
          exercise: props.exercise,
          onAnswer: (event: AnswerEvent) => emit('answer', event),
          onDone: () => emit('done'),
        }),
  });
}
