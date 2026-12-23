import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwStartCard from './TwStartCard.vue';

const meta = {
  title: 'UI/TwStartCard',
  component: TwStartCard,
  args: { label: 'Start here', icon: '🎓', title: 'Your first lesson', text: 'A few minutes, step by step.', action: 'Start the lesson' },
} satisfies Meta<typeof TwStartCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Start: Story = {};
export const Continue: Story = { args: { label: 'Continue', icon: '🎵', title: 'Ode to Joy', text: undefined, action: 'Play' } };
