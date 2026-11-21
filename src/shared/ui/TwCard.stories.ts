import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwCard from './TwCard.vue';

const meta = {
  title: 'UI/TwCard',
  component: TwCard,
  argTypes: { as: { control: 'select', options: ['div', 'li', 'section', 'article'] } },
  args: { as: 'div' },
  render: (args) => ({
    components: { TwCard },
    setup: () => ({ args }),
    template: '<TwCard v-bind="args"><p class="p-4">Card content</p></TwCard>',
  }),
} satisfies Meta<typeof TwCard>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
