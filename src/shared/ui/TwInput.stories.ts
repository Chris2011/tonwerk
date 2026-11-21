import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref, type ConcreteComponent } from 'vue';
import TwInput from './TwInput.vue';

const meta = {
  title: 'UI/TwInput',
  component: TwInput as unknown as ConcreteComponent,
  argTypes: { variant: { control: 'select', options: ['default', 'bare'] } },
  args: { variant: 'default' },
  render: (args) => ({
    components: { TwInput },
    setup: () => ({ args, text: ref('') }),
    template:
      '<TwInput v-bind="args" v-model="text" placeholder="Search…" aria-label="Search" /><p class="mt-2 text-sm">Value: {{ text }}</p>',
  }),
} satisfies Meta; // Meta<typeof X> cannot take a generic component, so args are untyped here

export default meta;
type Story = StoryObj;

export const Default: Story = {};
/** Without frame, e.g. the search line of a dialog. */
export const Bare: Story = { args: { variant: 'bare' } };
