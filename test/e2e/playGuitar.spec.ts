import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pluckedString, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** The open A string (A2) plucked every 400 ms, as the fake microphone (Chrome plays it in a loop). */
const PLUCK = Math.round(0.4 * SAMPLE_RATE);
const pluck = pluckedString(110, PLUCK);
const strings = Float32Array.from({ length: 10 * PLUCK }, (_, i) => 0.5 * pluck[i % PLUCK]!);
const wav = join(tmpdir(), 'tonwerk-a-string.wav');
writeFileSync(wav, writeWav(strings, SAMPLE_RATE));

/** Three open A strings on a guitar, as alphaTex; our own. */
const SONG = String.raw`\title "Open A" \tempo 90 \track "Guitar" \instrument 25 \staff {tabs} 0.5.4 0.5.4 0.5.4 r.4`;

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('play along on the guitar by microphone: the song waits for each A, the plucks hit', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'open-a.atex', mimeType: '', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Open A');
  await expect(page.getByTestId('play-along-input')).toHaveValue('play-guitar.microphone');
  // the note highway: one lane per string, the open A string's fret on each note
  await expect(page.getByTestId('play-along-view-falling')).toHaveText('Note highway');
  const notes = page.getByTestId('note-highway').getByTestId('highway-note');
  await expect(notes).toHaveCount(3);
  for (const note of await notes.all()) {
    await expect(note).toHaveText('0');
    await expect(note).toHaveAttribute('data-string', '1');
  }
  // or the tab scrolling from right to left: the same frets on the A string
  await page.getByTestId('play-along-view-tab').click();
  await expect(page.getByTestId('note-highway')).toBeHidden();
  const tab = page.getByTestId('tab-scroll').getByTestId('tab-note');
  await expect(tab).toHaveCount(3);
  await expect(tab.first()).toHaveText('0');
  await expect(tab.first()).toHaveAttribute('data-string', '1');
  // the wait mode: whenever the file's plucks come, the song waits for them
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  await page.getByTestId('play-along-start').click();
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^3 /);
  await expect(result.getByTestId('result-missed')).toHaveText('0');
});
