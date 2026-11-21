import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwDock from './TwDock.vue';

const meta = {
  title: 'UI/TwDock',
  component: TwDock,
  args: {
    label: 'Main navigation',
    items: [
      { to: '/', label: 'Home', icon: '🏠' },
      { to: '/plugins', label: 'Plugins', icon: '🧩' },
      { to: '/settings', label: 'Settings', icon: '⚙️' },
    ],
  },
} satisfies Meta<typeof TwDock>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
