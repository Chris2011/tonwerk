import { defineConfig, devices } from '@playwright/test';
import { RETURNING_USER } from './test/e2e/globalSetup';

/**
 * Two servers. Most tests use a built app (`vite build --mode development`, so dev-only plugins like the
 * example stay in) served as static files: many browsers at once load it fast, where the dev server – one
 * Node process transforming ~170 modules per page – made them time out. Specs that import app modules in the
 * page (`import('/src/…')`) need the dev server and run as their own project.
 *
 * Every test opens fresh browsers with audio worklets. On a busy machine (a virus scanner checking every file,
 * other apps) eight at once with 30 s each timed out at random; four at once with 60 s each runs green.
 */
const APP = 5198;
const DEV = 5199;
const NEEDS_DEV_SERVER = /(chords|latency|tunerSamples)\.spec\.ts$/;
const chrome = { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'chrome' };

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  workers: process.env.CI ? undefined : 4,
  timeout: 60_000,
  reporter: 'list',
  // Fixed browser language: the languages plugin follows it on first start.
  use: { trace: 'retain-on-failure', locale: 'en-US', storageState: RETURNING_USER },
  // Everyone starts as a returning user (the assistant left with "Later"); see the file.
  globalSetup: './test/e2e/globalSetup.ts',
  // Uses the installed Google Chrome; set PW_CHANNEL=chromium after `npx playwright install chromium`.
  projects: [
    { name: 'chrome', testIgnore: NEEDS_DEV_SERVER, use: { ...chrome, baseURL: `http://localhost:${APP}` } },
    { name: 'chrome-dev', testMatch: NEEDS_DEV_SERVER, use: { ...chrome, baseURL: `http://localhost:${DEV}` } },
  ],
  webServer: [
    {
      command: `npx vite build --mode development --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${APP} --strictPort`,
      url: `http://localhost:${APP}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      command: `npm run dev -- --port ${DEV} --strictPort`,
      url: `http://localhost:${DEV}`,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
