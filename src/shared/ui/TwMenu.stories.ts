import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwMenu from './TwMenu.vue';
import TwMenuItem from './TwMenuItem.vue';

const meta = {
  title: 'UI/TwMenu',
  component: TwMenu,
  subcomponents: { TwMenuItem },
  argTypes: { direction: { control: 'select', options: ['vertical', 'horizontal'] } },
  args: { direction: 'vertical' },
  render: (args) => ({
    components: { TwMenu, TwMenuItem },
    setup: () => ({ args }),
    template: `<TwMenu v-bind="args" class="w-60">
      <TwMenuItem to="/">Home (link)</TwMenuItem>
      <TwMenuItem active>Tuner (active)</TwMenuItem>
      <TwMenuItem>Metronome</TwMenuItem>
    </TwMenu>`,
  }),
} satisfies Meta<typeof TwMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Vertical: Story = {};
export const Horizontal: Story = { args: { direction: 'horizontal' } };
