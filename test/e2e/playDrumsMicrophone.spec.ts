import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { drumHit, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/** A kick drum every 400 ms, as the fake microphone (Chrome plays it in a loop). */
const BEAT = Math.round(0.4 * SAMPLE_RATE);
const kick = drumHit('kick', BEAT);
const wav = join(tmpdir(), 'tonwerk-kicks.wav');
writeFileSync(
  wav,
  writeWav(
    Float32Array.from({ length: 10 * BEAT }, (_, i) => kick[i % BEAT]!),
    SAMPLE_RATE,
  ),
);

/** A MIDI file of our own: three kicks on channel 10, a quarter apart. */
function kicks(): Buffer {
  const events = [0, 1, 2].flatMap((i) => [...(i ? [0x81, 0x70] : [0]), 0x99, 36, 100, 0x81, 0x70, 0x89, 36, 0]);
  const track = [...events, 0, 0xff, 0x2f, 0];
  const length = [24, 16, 8, 0].map((shift) => (track.length >>> shift) & 0xff);
  return Buffer.from([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, ...Buffer.from('MTrk'), ...length, ...track]);
}

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

test('play along on drums by microphone: the song waits for each kick, the kicks heard hit', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'kicks.mid', mimeType: 'audio/midi', buffer: kicks() });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await page.getByTestId('play-along-input').selectOption('play-drums.microphone');
  await expect(page.getByTestId('drum-lanes').getByTestId('drum-hit')).toHaveCount(3);
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  await page.getByTestId('play-along-start').click();
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^3 /);
});
