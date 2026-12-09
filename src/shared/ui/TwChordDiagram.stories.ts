import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwChordDiagram from './TwChordDiagram.vue';

const meta = {
  title: 'UI/TwChordDiagram',
  component: TwChordDiagram,
  args: {
    frets: [null, 3, 2, 0, 1, 0],
    fingers: [null, 3, 2, null, 1, null],
    strings: ['E', 'A', 'D', 'G', 'B', 'E'],
    label: 'C: finger 3 on the A string, fret 3, finger 2 on the D string, fret 2, finger 1 on the B string, fret 1',
  },
} satisfies Meta<typeof TwChordDiagram>;

export default meta;
type Story = StoryObj<typeof meta>;

export const C: Story = {};
/** The fingers come down one after the other. */
export const Animated: Story = { args: { animated: true } };
