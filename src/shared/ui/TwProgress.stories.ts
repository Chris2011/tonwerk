import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwProgress from './TwProgress.vue';

const meta = {
  title: 'UI/TwProgress',
  component: TwProgress,
  args: { value: 2, max: 5, label: 'Exercise 2 of 5' },
  decorators: [() => ({ template: '<div class="max-w-sm"><story /></div>' })],
} satisfies Meta<typeof TwProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Started: Story = {};
export const Done: Story = { args: { value: 5, label: 'Exercise 5 of 5' } };
