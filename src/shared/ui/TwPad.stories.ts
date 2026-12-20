import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import TwPad from './TwPad.vue';

const meta = {
  title: 'UI/TwPad',
  component: TwPad,
  args: { x: 0.5, y: 0.5, xLabel: 'How much', yLabel: 'How loud', left: 'Plain', right: 'Busy', bottom: 'Soft', top: 'Loud' },
  render: (args) => ({
    components: { TwPad },
    setup: () => ({ args, x: ref(args.x), y: ref(args.y) }),
    template: '<div class="w-64"><TwPad v-bind="args" v-model:x="x" v-model:y="y" /><p class="mt-2 text-sm">{{ x }} / {{ y }}</p></div>',
  }),
} satisfies Meta<typeof TwPad>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
