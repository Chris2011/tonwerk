import { defineConfig } from '@playwright/test';

/** The built desktop app on Windows: `npx playwright test -c test/desktop/playwright.config.ts` (after `npm run desktop:build`). */
export default defineConfig({ testDir: '.', timeout: 120_000, workers: 1, reporter: 'list', expect: { timeout: 30_000 } });
