import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import { hintsFor, piecesOf } from './codeText';
import TwCodeField from './TwCodeField.vue';

const WORDS = [{ text: 'kick', label: 'the big drum' }, { text: 'snare' }, { text: 'hihat' }];
const meta = {
  title: 'UI/TwCodeField',
  component: TwCodeField,
  args: {
    rows: 5,
    modelValue: '',
    hintsLabel: 'Suggestions',
    paint: (line: string) =>
      piecesOf(line, [
        [/\/\/.*/y, 'remark'],
        [/^\w+:/y, 'name'],
        [/"[^"]*"?/y, 'quote'],
        [/\d+/y, 'value'],
        [/[[\]|]/y, 'sign'],
      ]),
    suggest: (before: string, all: boolean) => {
      const typed = /\w*$/.exec(before)![0];
      return typed || all ? hintsFor(typed, WORDS) : undefined;
    },
  },
  render: (args) => ({
    components: { TwCodeField },
    setup: () => ({ args, text: ref('tempo: 100 // slow\ndrums: kick [snare snare]\npiano: "Am" | oops') }),
    template: '<TwCodeField v-bind="args" v-model="text" aria-label="Patterns" />',
  }),
} satisfies Meta<typeof TwCodeField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** A line with a mistake. */
export const Wrong: Story = { args: { wrong: [3] } };
