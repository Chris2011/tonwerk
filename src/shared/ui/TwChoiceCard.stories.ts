import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref, type ConcreteComponent } from 'vue';
import TwChoiceCard from './TwChoiceCard.vue';

const meta = {
  title: 'UI/TwChoiceCard',
  component: TwChoiceCard as unknown as ConcreteComponent,
  args: { name: 'mode', value: 'simple', title: 'Simple' },
  render: () => ({
    components: { TwChoiceCard },
    setup: () => ({ mode: ref('simple') }),
    template: `<div class="grid max-w-md gap-3">
      <TwChoiceCard v-model="mode" name="mode" value="simple" title="Simple" hint="Big buttons, no jargon." />
      <TwChoiceCard v-model="mode" name="mode" value="pro" title="Pro" hint="All tools and shortcuts." />
    </div>`,
  }),
} satisfies Meta; // Meta<typeof X> cannot take a generic component, so args are untyped here

export default meta;
export const Group: StoryObj = {};
