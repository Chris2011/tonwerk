import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';
import { RETURNING_USER } from './test/e2e/globalSetup';
import { writeWav } from './test/fixtures/wav';

/**
 * Screenshots for the README and the plugin pages (`npm run screenshots`): the production build (no example
 * plugin), light theme, English, a returning user, and Chrome's fake microphone playing the open A string.
 * Pictures land in `docs/screenshots/`.
 */
const PORT = 5197;

/** A 110 Hz string-like tone (A2) for the tuner; written before the browser starts, which reads it at launch. */
const RATE = 48000;
const A2_WAV = join(tmpdir(), 'tonwerk-shots-a2.wav');
const a2 = Float32Array.from({ length: 4 * RATE }, (_, i) =>
  [0.4, 1, 0.6, 0.4, 0.25].reduce((v, a, k) => v + 0.2 * a * Math.sin((2 * Math.PI * (k + 1) * 110 * i) / RATE), 0),
);
writeFileSync(A2_WAV, writeWav(a2, RATE));

export default defineConfig({
  testDir: 'test/screenshots',
  workers: 1,
  timeout: 90_000,
  reporter: 'list',
  globalSetup: './test/e2e/globalSetup.ts',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PW_CHANNEL ?? 'chrome',
    baseURL: `http://localhost:${PORT}`,
    locale: 'en-US',
    colorScheme: 'light',
    // the same picture every time: Taktilo stands still, and no message says the app is now offline too
    contextOptions: { reducedMotion: 'reduce' },
    serviceWorkers: 'block',
    viewport: { width: 1280, height: 800 },
    storageState: RETURNING_USER,
    permissions: ['microphone'],
    launchOptions: {
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${A2_WAV}`],
    },
  },
  webServer: {
    // mode screenshots: a production build that bundles the plugin packages (src/plugins/index.ts)
    command: `npx vite build --mode screenshots --outDir dist-shots && npx vite preview --outDir dist-shots --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
