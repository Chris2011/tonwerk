import type { StorybookConfig } from '@storybook/vue3-vite';

// Stories live next to their component in the UI library; the project's vite.config.ts (Vue, Tailwind, `@` alias) is reused.
const config: StorybookConfig = {
  stories: ['../src/shared/ui/**/*.stories.ts'],
  framework: '@storybook/vue3-vite',
};

export default config;
