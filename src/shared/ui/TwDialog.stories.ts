import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import TwButton from './TwButton.vue';
import TwDialog from './TwDialog.vue';

const meta = {
  title: 'UI/TwDialog',
  component: TwDialog,
  args: { label: 'Command palette', closeLabel: 'Close', open: false },
  render: (args) => ({
    components: { TwDialog, TwButton },
    setup: () => ({ args, open: ref(false) }),
    template: `<TwButton variant="primary" @click="open = true">Open dialog</TwButton>
      <TwDialog v-bind="args" v-model:open="open"><p class="p-6">Escape or a click outside closes it.</p></TwDialog>`,
  }),
} satisfies Meta<typeof TwDialog>;

export default meta;
export const Default: StoryObj<typeof meta> = {};
