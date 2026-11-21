import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwPageHeader from './TwPageHeader.vue';

const meta = {
  title: 'UI/TwPageHeader',
  component: TwPageHeader,
  args: { title: 'What do you want to do today?', subtitle: 'Tap a tile. You cannot break anything.' },
} satisfies Meta<typeof TwPageHeader>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
