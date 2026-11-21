import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwAlert from './TwAlert.vue';

const meta = {
  title: 'UI/TwAlert',
  component: TwAlert,
  argTypes: { tone: { control: 'select', options: ['info', 'success', 'error'] } },
  args: { tone: 'info', icon: 'ℹ️' },
  render: (args) => ({
    components: { TwAlert },
    setup: () => ({ args }),
    template: '<TwAlert v-bind="args">Saved in this browser.</TwAlert>',
  }),
} satisfies Meta<typeof TwAlert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {};
export const Success: Story = { args: { tone: 'success', icon: '✅' } };
export const Failure: Story = { args: { tone: 'error', icon: '⚠️' } };
