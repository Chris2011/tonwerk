import { expect, test } from '@playwright/test';

test('while the app loads, the page shows its name and that something happens', async ({ page }) => {
  let load = () => {};
  const held = new Promise<void>((resolve) => (load = resolve));
  await page.route(/\.js(\?|$)/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.getByRole('status', { name: 'Tonwerk is loading' })).toBeVisible();
  load();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Tonwerk is loading' })).toHaveCount(0);
});
