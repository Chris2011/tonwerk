import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import TwRange from './TwRange.vue';

const meta = {
  title: 'UI/TwRange',
  component: TwRange,
  args: { min: 30, max: 250, step: 1, label: 'Tempo', modelValue: 100 },
  render: (args) => ({
    components: { TwRange },
    setup: () => ({ args, bpm: ref(100) }),
    template: '<TwRange v-bind="args" v-model="bpm" /><p class="mt-2 text-sm">Value: {{ bpm }}</p>',
  }),
} satisfies Meta<typeof TwRange>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
export const Vertical: StoryObj<typeof meta> = { args: { vertical: true } };
