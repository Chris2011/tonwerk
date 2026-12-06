import type { Meta, StoryObj } from '@storybook/vue3-vite';
import TwIcon from './TwIcon.vue';

/** A star as a data address: any SVG works, only its shape counts. */
const STAR = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
)}`;

const meta = {
  title: 'UI/TwIcon',
  component: TwIcon,
  argTypes: { size: { control: 'select', options: ['sm', 'md', 'lg'] } },
  args: { src: STAR, size: 'md' },
  render: (args) => ({ components: { TwIcon }, setup: () => ({ args }), template: '<TwIcon v-bind="args" class="text-primary" />' }),
} satisfies Meta<typeof TwIcon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Medium: Story = {};
export const Large: Story = { args: { size: 'lg' } };
