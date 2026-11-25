import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import TwCheckCard from './TwCheckCard.vue';

const meta = {
  title: 'UI/TwCheckCard',
  component: TwCheckCard,
  args: { modelValue: false, title: 'Guitar' },
  render: () => ({
    components: { TwCheckCard },
    setup: () => ({ guitar: ref(true), piano: ref(false) }),
    template: `<div class="grid max-w-md gap-3">
      <TwCheckCard v-model="guitar" title="Guitar" hint="Acoustic or electric." />
      <TwCheckCard v-model="piano" title="Piano" hint="Or a keyboard." />
    </div>`,
  }),
} satisfies Meta<typeof TwCheckCard>;

export default meta;
export const Group: StoryObj<typeof meta> = {};
