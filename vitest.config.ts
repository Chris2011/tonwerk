import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'happy-dom',
      include: ['test/unit/**/*.test.ts'],
      setupFiles: ['test/setup.ts'],
    },
  }),
);
