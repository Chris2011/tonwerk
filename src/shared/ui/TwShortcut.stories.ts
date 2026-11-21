import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwShortcut from './TwShortcut.vue';

const meta = {
  title: 'UI/TwShortcut',
  component: TwShortcut,
  render: () => ({ components: { TwShortcut }, template: '<TwShortcut>Ctrl+K</TwShortcut>' }),
} satisfies Meta<typeof TwShortcut>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
