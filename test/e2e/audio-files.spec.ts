import { expect, test } from '@playwright/test';

test('studio: a WMA file and the sound of a video become tracks', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('mode-pro').click();
  for (const [n, file] of ['tone.wma', 'tone.avi'].entries()) {
    const chooser = page.waitForEvent('filechooser');
    await page.getByTestId('studio-add-file').click();
    await (await chooser).setFiles(`test/fixtures/audio/${file}`);
    await expect(page.getByTestId('studio-track')).toHaveCount(n + 1);
  }
});
