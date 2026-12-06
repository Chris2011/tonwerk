import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pluckedString, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** The open E string of a bass (E1, 41.2 Hz) plucked every 400 ms, as the fake microphone (Chrome plays it in a loop). */
const PLUCK = Math.round(0.4 * SAMPLE_RATE);
const pluck = pluckedString(41.2, PLUCK);
const strings = Float32Array.from({ length: 10 * PLUCK }, (_, i) => 0.5 * pluck[i % PLUCK]!);
const wav = join(tmpdir(), 'tonwerk-low-e-string.wav');
writeFileSync(wav, writeWav(strings, SAMPLE_RATE));

/** Three open E strings on a four-string bass, as alphaTex; our own. */
const SONG = String.raw`\title "Open E" \tempo 90 \track "Bass" \tuning G2 D2 A1 E1 \instrument 33 0.4.4 0.4.4 0.4.4 r.4`;

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('play along on the bass by microphone: four lanes, the song waits for each low E, the plucks hit', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'open-e.atex', mimeType: '', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Open E');
  await expect(page.getByTestId('play-along-input')).toHaveValue('play-guitar.bass');
  // the note highway with the bass' four strings, each note on the lowest
  const highway = page.getByTestId('note-highway');
  await expect(highway.locator('[data-string]:not([data-testid])')).toHaveCount(4);
  const notes = highway.getByTestId('highway-note');
  await expect(notes).toHaveCount(3);
  for (const note of await notes.all()) {
    await expect(note).toHaveText('0');
    await expect(note).toHaveAttribute('data-string', '0');
  }
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  await page.getByTestId('play-along-start').click();
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^3 /);
  await expect(result.getByTestId('result-missed')).toHaveText('0');
});
