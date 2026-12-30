import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import free from '../../src/plugins/builtin/soundfonts/free.json' with { type: 'json' };
import { writeWav } from '../fixtures/wav';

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
  await expect(page.getByTestId('toast').filter({ hasText: 'only the list of the sounds' })).toBeVisible();

  // the sound of the app is still there after a reload
  await page.goto('/studio/song');
  await page.getByTestId('studio-arm').click();
  await expect(choice.locator('option:checked')).toHaveText('Violin');
});

test('free instruments: found without the internet, one tap fetches one and it plays on a track', async ({ page }) => {
  const xylophone = free.instruments.find((i) => i.id === 'xylophone')!;
  const tone = writeWav(
    Float32Array.from({ length: 22_050 }, (_, i) => 0.3 * Math.sin((i * 2 * Math.PI * 440) / 22_050)),
    22_050,
  );
  const asked: string[] = [];
  let online = false;
  // the recordings are on GitHub: tests bring one tone of their own for all of them
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    const address = route.request().url();
    asked.push(address);
    await (!online
      ? route.abort()
      : address.endsWith('.sfz')
        ? route.fulfill({ body: `<region> sample=${xylophone.files[0]} lokey=40 hikey=90 pitch_keycenter=69` })
        : route.fulfill({ body: Buffer.from(tone) }));
  });
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-more-sounds').click();
  await page.getByTestId('soundfonts-free').click();
  await page.getByTestId('free-instruments-search').fill('xylo');
  const one = page.getByTestId('free-instrument-xylophone');
  await expect(one).toBeVisible();
  expect(asked).toEqual([]);

  // no connection: a message, and it can be tried again
  await one.getByTestId('free-instrument-get').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'could not be fetched' })).toBeVisible({ timeout: 15_000 });
  online = true;
  asked.length = 0;
  await one.getByTestId('free-instrument-get').click();
  await expect(page.getByTestId('soundfonts-font').locator('option:checked')).toHaveText('Xylophone');
  expect(asked).toHaveLength(xylophone.files.length + 1);
  await page.getByTestId('soundfonts-hear').click();
  await page.getByTestId('soundfonts-take').click();
  await expect(page.getByTestId('studio-instrument-choice').locator('option:checked')).toHaveText('Xylophone');

  // it stays on this device
  await page.goto('/soundfonts/free');
  await expect(one).toContainText('On this device');
  await expect(one.getByTestId('free-instrument-show')).toBeVisible();
});
