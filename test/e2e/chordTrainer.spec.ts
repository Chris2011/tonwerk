import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pluckedString, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** An E minor chord strummed every two seconds, as the fake microphone (Chrome plays it in a loop); our own. */
const STRUM = 2 * SAMPLE_RATE;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const em = [40, 47, 52, 55, 59, 64].map((midi, k) => pluckedString(hz(midi), STRUM, { seed: k + 1 }));
const signal = Float32Array.from({ length: 4 * STRUM }, (_, i) => 0.3 * em.reduce((sum, string) => sum + string[i % STRUM]!, 0));
const wav = join(tmpdir(), 'tonwerk-e-minor.wav');
writeFileSync(wav, writeWav(signal, SAMPLE_RATE));

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('chord trainer: free play hears the E minor the microphone plays', async ({ page }) => {
  await page.goto('/chord-trainer');
  await page.getByTestId('chord-trainer-mode-free').click();
  await page.getByTestId('chord-trainer-listen').click();
  await expect(page.getByTestId('chord-trainer-free')).toHaveText('Em', { timeout: 15_000 });
  await expect(page.getByTestId('chord-trainer-heard')).toContainText('Em');
});
