import { defineConfig, devices } from '@playwright/test';
import { RETURNING_USER } from './test/e2e/globalSetup';

const port = 5199;

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  reporter: 'list',
  // Fixed browser language: the languages plugin follows it on first start.
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', locale: 'en-US', storageState: RETURNING_USER },
  // Everyone starts as a returning user (the assistant left with "Later"); see the file.
  globalSetup: './test/e2e/globalSetup.ts',
  // Uses the installed Google Chrome; set PW_CHANNEL=chromium after `npx playwright install chromium`.
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'chrome' } }],
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: !process.env.CI,
  },
});
