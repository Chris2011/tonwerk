import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref, type ConcreteComponent } from 'vue';
import TwSegmentedControl from './TwSegmentedControl.vue';

const meta = {
  title: 'UI/TwSegmentedControl',
  component: TwSegmentedControl as unknown as ConcreteComponent,
  args: {
    label: 'Theme',
    options: [
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
      { value: 'system', label: 'System' },
    ],
  },
  render: (args) => ({
    components: { TwSegmentedControl },
    setup: () => ({ args, theme: ref('system') }),
    template: '<TwSegmentedControl v-bind="args" v-model="theme" /><p class="mt-2 text-sm">Value: {{ theme }}</p>',
  }),
} satisfies Meta; // Meta<typeof X> cannot take a generic component, so args are untyped here

export default meta;
export const Default: StoryObj = {};
