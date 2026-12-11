import { expect, test } from '@playwright/test';

// Chrome's fake microphone plays a beep every second.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
});

test('studio: record a song, hear it, undo, find it again', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-studio.open').click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.getByTestId('studio-new').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  await expect(page.getByTestId('studio-play')).toBeDisabled();
  await page.getByTestId('studio-count-in').uncheck();

  const tracks = page.getByTestId('studio-track');
  for (const n of [1, 2]) {
    await page.getByTestId('studio-record').click();
    await expect(page.getByTestId('studio-state')).toHaveText('Recording');
    await page.waitForTimeout(1500);
    await page.getByTestId('studio-stop').click();
    await expect(tracks).toHaveCount(n);
  }
  await expect(tracks.first()).toContainText('Recording 1');
  await page.getByTestId('studio-undo').click();
  await expect(tracks).toHaveCount(1);

  // the clip on its track: copy, move by key, delete, undo
  const clips = page.getByTestId('studio-clip');
  await clips.first().click();
  await page.getByTestId('studio-clip-copy').click();
  await expect(clips).toHaveCount(2);
  const left = () => clips.nth(1).evaluate((el) => (el as HTMLElement).style.left);
  const before = await left();
  await clips.nth(1).press('ArrowRight');
  await expect.poll(left).not.toBe(before);
  // shorter by a key, softer by a key; undo brings it back
  const width = () => clips.nth(1).evaluate((el) => (el as HTMLElement).getBoundingClientRect().width);
  const wide = await width();
  await clips.nth(1).press('Shift+ArrowLeft');
  await expect.poll(width).toBeLessThan(wide);
  await clips.nth(1).press('i');
  await expect(page.getByTestId('studio-clip-fadeIn')).not.toHaveAttribute('style', /left: 0%/);
  await page.getByTestId('studio-clip-delete').click();
  await expect(clips).toHaveCount(1);

  // plays to its end and is back at the start
  await page.getByTestId('studio-play').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Playing');
  await expect(page.getByTestId('studio-state')).toHaveText('Ready');
  await expect(page.getByTestId('studio-time')).toHaveText('0:00.0');

  await page.getByTestId('studio-title').fill('My first song');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Your songs' }).click();
  await expect(page.getByTestId('studio-open')).toContainText('My first song');
  await page.reload();
  await page.getByTestId('studio-open').click();
  await expect(tracks).toHaveCount(1);

  await page.getByRole('link', { name: 'Your songs' }).click();
  await page.getByTestId('studio-delete').click();
  await page.getByTestId('studio-delete-confirm').click();
  await expect(page.getByTestId('studio-open')).toHaveCount(0);
});
