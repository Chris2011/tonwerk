import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { SAMPLE_RATE, sungVowel } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** An A sung every 600 ms, a breath between, as the fake microphone (Chrome plays it in a loop). */
const PERIOD = Math.round(0.6 * SAMPLE_RATE);
const la = sungVowel(440, Math.round(0.4 * SAMPLE_RATE));
const wav = join(tmpdir(), 'tonwerk-la.wav');
writeFileSync(
  wav,
  writeWav(
    Float32Array.from({ length: 10 * PERIOD }, (_, i) => la[i % PERIOD] ?? 0),
    SAMPLE_RATE,
  ),
);

/** An UltraStar song of our own: three A's (pitch 9 above middle C), "La la la". */
const SONG = '#TITLE:La\n#ARTIST:Tonwerk\n#BPM:120\n#GAP:500\n: 0 4 9 La\n: 8 4 9  la\n: 16 4 9  la\nE\n';

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('sing along by microphone: the words, the song waits for each note, the notes sung hit', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'la.txt', mimeType: 'text/plain', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByTestId('play-along-input')).toHaveValue('play-vocals.microphone');
  await expect(page.getByTestId('melody-lane').getByTestId('melody-note')).toHaveCount(3);
  await expect(page.getByTestId('melody-lyrics')).toContainText('La la la');
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  await page.getByTestId('play-along-start').click();
  // the pitch line appears as the microphone is heard
  await expect(page.getByTestId('melody-dot').first()).toBeVisible({ timeout: 10_000 });
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^3 /);
});
