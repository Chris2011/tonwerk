import { expect, test } from '@playwright/test';

// The installed app (MASTERPLAN 7.11), on the production build: the only one that registers the service worker.

test('the app can be installed: a manifest with name, icons and song file types', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'Tonwerk', display: 'standalone', start_url: '/' });
  for (const icon of manifest.icons) {
    expect((await request.get(icon.src)).ok()).toBe(true);
  }
  expect(manifest.icons.map((i: { purpose?: string }) => i.purpose)).toContain('maskable');
  expect(manifest.file_handlers[0].accept['application/x-guitar-pro']).toContain('.gp');
  expect((await request.get('/icons/apple-touch-icon.png')).ok()).toBe(true);
});

test('once cached, Tonwerk starts and opens its pages without internet, SoundFont included', async ({ page, context }) => {
  await page.goto('/');
  // Caching 4.5 MB takes a while on a busy machine.
  await expect(page.getByTestId('toast').filter({ hasText: 'works without internet' })).toBeVisible({ timeout: 20_000 });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What would you like to do today?');
  await page.getByTestId('tile-tuner.open').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuner');
  const soundFont = await page.evaluate(async () => (await fetch('/soundfont/sonivox.sf3')).ok);
  expect(soundFont).toBe(true);
});
