import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwCardButton from './TwCardButton.vue';

const meta = {
  title: 'UI/TwCardButton',
  component: TwCardButton,
  args: {
    title: 'Tune instrument',
    icon: '🎸',
    description: 'Play a note – the app says if it is too high or too low.',
    meta: 'Coming soon · Phase 1',
    accent: 'var(--color-primary)',
    muted: false,
  },
  decorators: [() => ({ template: '<div class="max-w-xs"><story /></div>' })],
} satisfies Meta<typeof TwCardButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Button: Story = {};
export const Muted: Story = { args: { muted: true } };
/** Something begun and not finished: a bar along the bottom, the same in words in the meta line. */
export const InProgress: Story = { args: { title: 'Go on', meta: 'Step 3 of 6', progress: 0.5 } };
/** With `to` the card is a router link. */
export const Link: Story = { args: { to: '/glossary', meta: '' } };
