import { expect, test } from '@playwright/test';

/** A MIDI file of our own: a piano C (channel 1) and a kick (channel 10) together, twice, a quarter apart. */
function pianoAndDrums(): Buffer {
  const beat = (delta: number[]) => [...delta, 0x90, 60, 90, 0, 0x99, 36, 100, 0x83, 0x60, 0x80, 60, 0, 0, 0x89, 36, 0];
  const track = [...beat([0]), ...beat([0]), 0, 0xff, 0x2f, 0];
  const length = [24, 16, 8, 0].map((shift) => (track.length >>> shift) & 0xff);
  return Buffer.from([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, ...Buffer.from('MTrk'), ...length, ...track]);
}

test('the band mode: a second player takes the drums – a lane, a source and a score each', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'band.mid', mimeType: 'audio/midi', buffer: pianoAndDrums() });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();

  await expect(page.getByTestId('play-along-source')).toHaveCount(0);
  await page.getByTestId('play-along-add-player').click();
  // the new player takes the track nobody plays: the drums
  await page.getByTestId('play-along-input-1').selectOption('play-drums.microphone');
  await expect(page.getByTestId('play-along-source-1').locator('option')).toHaveText(['Everything', 'Input 1', 'Input 2']);
  await expect(page.getByTestId('play-along-lane-0').getByTestId('falling-notes')).toBeVisible();
  await expect(page.getByTestId('play-along-lane-1').getByTestId('drum-lanes')).toBeVisible();

  // nobody plays: both parts are missed, each player gets their score
  await page.getByTestId('play-along-input-1').selectOption('play-drums.pads');
  await page.getByTestId('play-along-input').selectOption('play-keys.screen');
  await page.getByTestId('play-along-start').click();
  await expect(page.getByTestId('play-along-result')).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByTestId('play-along-result').nth(1).getByTestId('result-missed')).toHaveText('2');

  await page.getByTestId('play-along-remove-1').click();
  await expect(page.getByTestId('play-along-lane-1')).toHaveCount(0);
});
