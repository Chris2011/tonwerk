import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { bandSong } from '../fixtures/bandSong';
import { expectAllHit, openPlayAlong } from '../fixtures/playAlongPage';
import { SAMPLE_RATE, sungVowel } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** An A sung every 600 ms, a breath between, as the fake microphone (Chrome plays it in a loop). */
const PERIOD = Math.round(0.6 * SAMPLE_RATE);
const la = sungVowel(220, Math.round(0.4 * SAMPLE_RATE));
const wav = join(tmpdir(), 'tonwerk-accepted-la.wav');
writeFileSync(
  wav,
  writeWav(
    Float32Array.from({ length: 10 * PERIOD }, (_, i) => la[i % PERIOD] ?? 0),
    SAMPLE_RATE,
  ),
);

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

// The fourth of the four in playAlongAccepted.spec.ts.
test('acceptance 7.5: the same song sung, an octave below what is written', async ({ page }) => {
  test.setTimeout(60_000);
  await openPlayAlong(page, 'same-song.mid', bandSong());
  await page.getByTestId('play-along-track').selectOption({ label: 'Voice' });
  await expect(page.getByTestId('play-along-input')).toHaveValue('play-vocals.microphone');
  await expect(page.getByTestId('melody-lane')).toBeVisible();
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  await page.getByTestId('play-along-start').click();
  await expectAllHit(page, 3);
});
