import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import TwPianoKeyboard from './TwPianoKeyboard.vue';

const meta = {
  title: 'UI/TwPianoKeyboard',
  component: TwPianoKeyboard,
  argTypes: { labels: { control: 'select', options: ['none', 'c', 'white'] } },
  args: { from: 60, to: 72, labels: 'c', label: 'Piano', marked: [64] },
  render: (args) => ({
    components: { TwPianoKeyboard },
    setup: () => {
      const pressed = ref<number[]>([]);
      return {
        args,
        pressed,
        on: (m: number) => (pressed.value = [...pressed.value, m]),
        off: (m: number) => (pressed.value = pressed.value.filter((p) => p !== m)),
      };
    },
    template:
      '<TwPianoKeyboard v-bind="args" :pressed="pressed" @note-on="on" @note-off="off" /><p class="mt-2 text-sm">Pressed: {{ pressed }}</p>',
  }),
} satisfies Meta<typeof TwPianoKeyboard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OneOctave: Story = {};
/** Two octaves with every white key named, as in the first lessons. */
export const TwoOctaves: Story = { args: { from: 48, to: 72, labels: 'white', marked: [] } };
/** A chord to press with its fingers (piano: 1 = thumb … 5 = little finger): E minor, right hand. */
export const Fingers: Story = { args: { marked: [64, 67, 71], fingers: { 64: 1, 67: 3, 71: 5 }, labels: 'white' } };
/** After an answer: the right key green, the wrong one red. */
export const Answered: Story = { args: { marked: [], right: [64], wrong: [65] } };
