import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwButton from './TwButton.vue';
import TwLinkCard from './TwLinkCard.vue';

const meta = {
  title: 'UI/TwLinkCard',
  component: TwLinkCard,
  args: {
    title: 'Chord trainer',
    description: 'Play the chord it asks for, change between two chords for a minute.',
    meta: 'Version 1.0.0',
    to: '/plugins/chord-trainer',
  },
  decorators: [() => ({ template: '<div class="max-w-xs"><story /></div>' })],
} satisfies Meta<typeof TwLinkCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {};
/** Buttons of its own, inside the card: they do not open the link. */
export const WithActions: Story = {
  render: (args) => ({
    components: { TwLinkCard, TwButton },
    setup: () => ({ args }),
    template:
      '<TwLinkCard v-bind="args"><template #actions><TwButton size="sm" variant="primary">Copy address</TwButton></template></TwLinkCard>',
  }),
};
