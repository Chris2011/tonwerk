import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwIconButton from './TwIconButton.vue';

const meta = {
  title: 'UI/TwIconButton',
  component: TwIconButton,
  argTypes: { size: { control: 'select', options: ['xs', 'sm', 'md'] } },
  args: { label: 'Settings', size: 'md' },
  render: (args) => ({ components: { TwIconButton }, setup: () => ({ args }), template: '<TwIconButton v-bind="args">⚙️</TwIconButton>' }),
} satisfies Meta<typeof TwIconButton>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
