import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwWaveform from './TwWaveform.vue';

/** Peaks of a note that swells and dies away: low, high for each 256 frames. */
const peaks = Int16Array.from({ length: 400 }, (_, i) => {
  const level = Math.round(32767 * Math.sin((Math.PI * Math.floor(i / 2)) / 200) ** 2);
  return i % 2 ? level : -level;
});

const meta = {
  title: 'UI/TwWaveform',
  component: TwWaveform,
  args: { peaks, offset: 0, length: 200 * 256 },
  decorators: [() => ({ template: '<div class="h-16 w-96 text-primary"><story /></div>' })],
} satisfies Meta<typeof TwWaveform>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Whole: Story = {};
export const SecondHalf: Story = { args: { offset: 100 * 256, length: 100 * 256 } };
