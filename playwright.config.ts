import { defineConfig, devices } from '@playwright/test';
import { RETURNING_USER } from './test/e2e/globalSetup';

/**
 * Three servers. Most tests use a built app (`vite build --mode development`, so dev-only plugins like the
 * example stay in) served as static files: many browsers at once load it fast, where the dev server – one
 * Node process transforming ~170 modules per page – made them time out. Specs that import app modules in the
 * page (`import('/src/…')`) need the dev server and run as their own project. The installed app (service worker,
 * offline) is tested on the production build, the only one that registers the worker.
 *
 * Every test opens fresh browsers with audio worklets. On a busy machine (a virus scanner checking every file,
 * other apps) eight at once with 30 s each timed out at random; four at once with 60 s each runs green.
 */
const APP = 5198;
const DEV = 5199;
/** The production build, for the installed app: only there the service worker is registered. */
const PROD = 5196;
const NEEDS_DEV_SERVER = /(chords|latency|onsets|soundSamples)\.spec\.ts$/;
/** The remote API sends each request to the tab that said hello last: alone, after the other dev server specs. */
const REMOTE = /remote\.spec\.ts$/;
const NEEDS_PRODUCTION = /(pwa|acceptance)\.spec\.ts$/;
const chrome = { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'chrome' };

export default defineConfig({
  testDir: 'test/e2e',
  fullyParallel: true,
  workers: process.env.CI ? undefined : 4,
  timeout: 60_000,
  // On CI (GitHub Actions) also an HTML report for the uploaded artifact, and one retry: a test that passes on the
  // second try is listed as flaky instead of failing the run on a busy runner.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  retries: process.env.CI ? 1 : 0,
  // Ten failures mean something general is broken: stop, so that the report is kept before the job's time limit.
  maxFailures: process.env.CI ? 10 : 0,
  // CI runners are slower than a desktop: alphaTab and the SoundFont take longer to load there.
  expect: { timeout: process.env.CI ? 10_000 : 5_000 },
  // Fixed browser language: the languages plugin follows it on first start.
  use: { trace: 'retain-on-failure', locale: 'en-US', storageState: RETURNING_USER },
  // Everyone starts as a returning user (the assistant left with "Later"); see the file.
  globalSetup: './test/e2e/globalSetup.ts',
  // Uses the installed Google Chrome; set PW_CHANNEL=chromium after `npx playwright install chromium`.
  projects: [
    { name: 'chrome', testIgnore: [NEEDS_DEV_SERVER, REMOTE, NEEDS_PRODUCTION], use: { ...chrome, baseURL: `http://localhost:${APP}` } },
    { name: 'chrome-dev', testMatch: NEEDS_DEV_SERVER, use: { ...chrome, baseURL: `http://localhost:${DEV}` } },
    { name: 'chrome-remote', testMatch: REMOTE, dependencies: ['chrome-dev'], use: { ...chrome, baseURL: `http://localhost:${DEV}` } },
    { name: 'chrome-prod', testMatch: NEEDS_PRODUCTION, use: { ...chrome, baseURL: `http://localhost:${PROD}` } },
  ],
  webServer: [
    {
      command: `npx vite build --mode development --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${APP} --strictPort`,
      url: `http://localhost:${APP}`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
    {
      // mode acceptance: a production build that bundles the plugin packages (src/plugins/index.ts)
      command: `npx vite build --mode acceptance --outDir dist-pwa && npx vite preview --outDir dist-pwa --port ${PROD} --strictPort`,
      url: `http://localhost:${PROD}`,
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
