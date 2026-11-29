import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import TwTextarea from './TwTextarea.vue';

const meta = {
  title: 'UI/TwTextarea',
  component: TwTextarea,
  args: { rows: 2, modelValue: '' },
  render: (args) => ({
    components: { TwTextarea },
    setup: () => ({ args, text: ref('') }),
    template: '<TwTextarea v-bind="args" v-model="text" placeholder="Ask something…" aria-label="Message" />',
  }),
} satisfies Meta<typeof TwTextarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** Taller, for longer texts. */
export const Tall: Story = { args: { rows: 5 } };
