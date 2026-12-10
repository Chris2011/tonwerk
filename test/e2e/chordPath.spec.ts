import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pluckedString, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** The low E string plucked, then an open E minor chord (E2 B2 E3 G3 B3 E4), string-like: the fake microphone. */
const NOTES = [40, 47, 52, 55, 59, 64].map((midi) => 440 * 2 ** ((midi - 69) / 12));
const chord = Float32Array.from({ length: 3 * SAMPLE_RATE }, (_, i) =>
  NOTES.reduce(
    (sum, f) => sum + [1, 0.5, 0.33, 0.25].reduce((v, a, k) => v + 0.04 * a * Math.sin((2 * Math.PI * (k + 1) * f * i) / SAMPLE_RATE), 0),
    0,
  ),
);
const wav = join(tmpdir(), 'tonwerk-chord-path.wav');
const string = pluckedString(82.41, SAMPLE_RATE);
const heard = Float32Array.from({ length: 6 * SAMPLE_RATE }, (_, i) =>
  i < 3 * SAMPLE_RATE ? 0.5 * string[i % SAMPLE_RATE]! : chord[i - 3 * SAMPLE_RATE]!,
);
writeFileSync(wav, writeWav(heard, SAMPLE_RATE));

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('acceptance 7.5c: a beginner completes the first level of the chord path, with feedback, and the next one opens', async ({ page }) => {
  await page.goto('/learn-path');
  const path = page.getByTestId('learn-path-learn-guitar.chords');
  await expect(path.getByTestId('learn-unit-strings')).toBeDisabled();
  await path.getByTestId('learn-unit-holding').click();
  for (const title of ['Sit and hold it', 'Your two hands']) {
    await expect(page.getByTestId('lesson')).toContainText(title);
    await page.getByTestId('exercise-next').click();
  }
  await expect(page.getByTestId('play-hint')).toHaveText('Low E string (the thickest), open');
  await page.getByTestId('play-mic').click();
  await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!', { timeout: 15_000 });
  await page.getByTestId('exercise-next').click();
  await page.getByTestId('learn-back').click();
  await expect(path.getByTestId('learn-unit-strings')).toBeEnabled();
});

test('the chord path: E minor explained, shown and heard by microphone', async ({ page }) => {
  await page.goto('/learn-path/learn-guitar.chords/em');
  await expect(page.getByTestId('lesson')).toContainText('Reading a chord diagram');
  await page.getByTestId('exercise-next').click();
  await expect(page.getByTestId('lesson')).toContainText('E minor: two fingers');
  await page.getByTestId('exercise-next').click();

  await expect(page.getByTestId('chord-name')).toHaveText('Em');
  await expect(page.getByTestId('chord-diagram').locator('[data-finger]')).toHaveCount(2);
  await expect(page.getByTestId('chord-diagram')).toHaveAttribute('aria-label', /finger 2 on the A string, fret 2/);
  await page.getByTestId('play-mic').click();
  await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!', { timeout: 15_000 });
  await page.getByTestId('exercise-next').click();
  await expect(page.getByTestId('learn-result')).toBeVisible();
});

test('a chord that is not recognised can be skipped; the song at the end plays along', async ({ page }) => {
  await page.goto('/learn-path/learn-guitar.chords/song');
  await page.getByTestId('exercise-next').click();
  const chords = page.getByTestId('chord-sequence').getByRole('listitem');
  await expect(chords).toHaveText(['G', 'C', 'G', 'D', 'G', 'C', 'G', 'D', 'G']);
  for (let i = 0; i < 9; i++) {
    await page.getByTestId('chord-skip').click();
  }
  await page.getByTestId('exercise-next').click();
  await page.getByTestId('learn-play-along').click();
  await expect(page.getByTestId('play-along-track').locator('option:checked')).toHaveText('Chords');
  await expect(page.getByTestId('play-along-roles')).toContainText('Melody');
});
