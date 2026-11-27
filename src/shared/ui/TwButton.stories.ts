import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwButton from './TwButton.vue';

const meta = {
  title: 'UI/TwButton',
  component: TwButton,
  argTypes: {
    variant: { control: 'select', options: ['default', 'primary', 'success', 'ghost', 'outline', 'bare'] },
    size: { control: 'select', options: ['xs', 'sm', 'md', 'lg'] },
  },
  args: { variant: 'primary', size: 'md', block: false, square: false },
  render: (args) => ({ components: { TwButton }, setup: () => ({ args }), template: '<TwButton v-bind="args">Play</TwButton>' }),
} satisfies Meta<typeof TwButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Default: Story = { args: { variant: 'default' } };
export const Success: Story = { args: { variant: 'success' } };
/** A wrong answer. */
export const Error: Story = { args: { variant: 'error' } };
export const Ghost: Story = { args: { variant: 'ghost' } };
export const Outline: Story = { args: { variant: 'outline' } };
/** Element only, without the button look – the base for card, menu row and text link. */
export const Bare: Story = { args: { variant: 'bare' } };
/** With `to` it renders a router link that looks the same. */
export const Link: Story = { args: { to: '/settings' } };
export const Sizes: Story = {
  render: () => ({
    components: { TwButton },
    setup: () => ({ sizes: ['xs', 'sm', 'md', 'lg'] as const }),
    template: '<div class="flex items-center gap-2"><TwButton v-for="s in sizes" :key="s" :size="s">{{ s }}</TwButton></div>',
  }),
};
