import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('more sounds: search, take one for a track, add a SoundFont and remove it', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-more-sounds').click();
  await expect(page.getByTestId('soundfonts-take')).toHaveCount(132);
  await page.getByTestId('soundfonts-search').fill('violin');
  await expect(page.getByTestId('soundfonts-take')).toHaveCount(1);
  await page.getByTestId('soundfonts-hear').click();
  await page.getByTestId('soundfonts-take').click();
  const choice = page.getByTestId('studio-instrument-choice');
  await expect(choice.locator('option:checked')).toHaveText('Violin');

  // a font of one's own
  await page.getByTestId('studio-more-sounds').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('soundfonts-add').click();
  await (
    await chooser
  ).setFiles({
    name: 'My band.sf2',
    mimeType: 'application/octet-stream',
    buffer: await readFile('node_modules/@coderline/alphatab/dist/soundfont/sonivox.sf2'),
  });
  await expect(page.getByTestId('soundfonts-font').locator('option:checked')).toHaveText('My band');
  await page.getByTestId('soundfonts-remove').click();
  await page.getByTestId('soundfonts-remove-yes').click();
  await expect(page.getByTestId('soundfonts-font')).toHaveCount(0);

  // an .sfz alone has no sound
  const alone = page.waitForEvent('filechooser');
  await page.getByTestId('soundfonts-add').click();
  await (await alone).setFiles({ name: 'Piano.sfz', mimeType: 'text/plain', buffer: Buffer.from('<region> sample=a.wav') });
  await expect(page.getByTestId('toast').first()).toContainText('only the list of the sounds');

  // the sound of the app is still there after a reload
  await page.goto('/studio/song');
  await page.getByTestId('studio-arm').click();
  await expect(choice.locator('option:checked')).toHaveText('Violin');
});
