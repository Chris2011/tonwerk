import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwBadge from './TwBadge.vue';

const meta = {
  title: 'UI/TwBadge',
  component: TwBadge,
  argTypes: { tone: { control: 'select', options: ['neutral', 'success', 'error', 'primary'] } },
  args: { tone: 'neutral' },
  render: (args) => ({ components: { TwBadge }, setup: () => ({ args }), template: '<TwBadge v-bind="args">active</TwBadge>' }),
} satisfies Meta<typeof TwBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Neutral: Story = {};
export const Success: Story = { args: { tone: 'success' } };
export const Failure: Story = { args: { tone: 'error' } };
export const Primary: Story = { args: { tone: 'primary' } };
