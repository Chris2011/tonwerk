import { expect, test, type Page } from '@playwright/test';

/** Everything to tap that is smaller than 44 × 44 px – but the keys of a piano and words with a tip. */
const small = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('#app :is(button, a[href], select, input, textarea, summary)')]
      .filter((el) => el.checkVisibility() && !el.closest('[data-midi], [aria-expanded].underline, .sr-only'))
      .map((el) => ({ el, box: (el.closest('label') ?? el).getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && (box.width < 43.5 || box.height < 43.5))
      .map(({ el, box }) => `${el.dataset.testid ?? el.textContent?.trim()} ${Math.round(box.width)}×${Math.round(box.height)}`),
  );

test.describe('on a phone', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('everything is big enough to tap', async ({ page }) => {
    for (const path of ['/', '/learn-path', '/tuner', '/metronome-ui', '/beat-maker', '/sound-editor', '/faq', '/plugins', '/settings']) {
      await page.goto(path);
      await expect(page.locator('main :is(h1, h2)').first()).toBeVisible();
      await expect.poll(() => small(page), { message: path }).toEqual([]);
    }
    await page.goto('/studio');
    await page.getByTestId('studio-new').click();
    await page.getByTestId('studio-add').click();
    await page.getByTestId('studio-add-instrument').click();
    await expect(page.getByTestId('studio-track')).toHaveCount(1);
    expect(await small(page)).toEqual([]);
    // the head of a track has three buttons, the rest of its tools are behind "⋯"
    await expect(page.getByTestId('studio-lines')).toBeHidden();
    await page.getByTestId('studio-more').click();
    await page.getByTestId('studio-more-lines').click();
    await expect(page.getByTestId('studio-automation-tools')).toBeVisible();
    expect(await small(page)).toEqual([]);
    await page.getByTestId('studio-more-delete').click();
    await expect(page.getByTestId('studio-track')).toHaveCount(0);
    await expect(page.getByTestId('studio-track-more')).toHaveCount(0);
    await page.getByTestId('studio-undo').click();
    await page.getByTestId('studio-mixer').click();
    await expect(page.getByTestId('mixer-fader').first()).toBeVisible();
    expect(await small(page)).toEqual([]);
  });

  test('Taktilo sits in the dock, beside its places', async ({ page }) => {
    await page.goto('/');
    const taktilo = (await page.getByTestId('taktilo-button').boundingBox())!;
    const dock = (await page.getByRole('navigation').last().boundingBox())!;
    const last = (await page.getByTestId('dock-nav-settings').boundingBox())!;
    expect(taktilo.y).toBeGreaterThanOrEqual(dock.y);
    expect(taktilo.x).toBeGreaterThanOrEqual(last.x + last.width);
  });
});

test('Taktilo stands beside the page, not on it, whatever the width', async ({ page }) => {
  await page.goto('/');
  for (const width of [768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const taktilo = (await page.getByTestId('taktilo-button').boundingBox())!;
    const tiles = await page
      .locator('main a, main button')
      .evaluateAll((all) => Math.max(...all.map((el) => el.getBoundingClientRect().right)));
    expect(tiles, `${width} px`).toBeLessThanOrEqual(taktilo.x);
  }
});
