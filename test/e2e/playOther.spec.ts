import { expect, test } from '@playwright/test';

/** A MIDI file of our own: a flute (General MIDI 74, counted from 0: 73) playing three notes, a quarter apart. */
function flute(): Buffer {
  const notes = [72, 74, 76].flatMap((note) => [0, 0x90, note, 90, 0x83, 0x60, 0x80, note, 0]);
  const track = [0, 0xc0, 73, ...notes, 0, 0xff, 0x2f, 0];
  const length = [24, 16, 8, 0].map((shift) => (track.length >>> shift) & 0xff);
  return Buffer.from([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, ...Buffer.from('MTrk'), ...length, ...track]);
}

test('a flute part plays along by microphone or a MIDI instrument, its melody as a line', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'flute.mid', mimeType: 'audio/midi', buffer: flute() });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  const input = page.getByTestId('play-along-input');
  await expect(input.locator('option')).toHaveText(['Instrument (microphone)', 'MIDI instrument']);
  await expect(page.getByTestId('melody-lane').getByTestId('melody-note')).toHaveCount(3);
  await expect(page.getByTestId('play-along-view-falling')).toHaveText('Melody');
});
