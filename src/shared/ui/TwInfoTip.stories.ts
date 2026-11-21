import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwInfoTip from './TwInfoTip.vue';

const meta = {
  title: 'UI/TwInfoTip',
  component: TwInfoTip,
  args: { title: 'Capo', text: 'A clamp on the neck that raises all strings by the same amount.' },
  render: (args) => ({
    components: { TwInfoTip },
    setup: () => ({ args }),
    template: '<p class="pb-24">Put a <TwInfoTip v-bind="args" /> on fret 2.</p>',
  }),
} satisfies Meta<typeof TwInfoTip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** Without `text` only the word is shown. */
export const WithoutText: Story = { args: { text: '' } };
