import { expect, test } from '@playwright/test';

test('the help knows the open page: what it is for, its tour and its questions', async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('open-help').click();
  const here = page.getByTestId('help-page');
  await expect(here).toContainText('Learn an instrument');
  const question = here.getByTestId('help-page-question').first();
  await expect(question.locator('p')).toBeHidden();
  await question.locator('summary').click();
  await expect(question.locator('p')).toBeVisible();

  // the start page has nothing of its own to tell; its guides are there all the same
  await page.goto('/');
  await page.getByTestId('open-help').click();
  await expect(page.getByTestId('help-guide-library.addSong')).toBeVisible();
  await expect(page.getByTestId('help-shortcuts')).toBeVisible();
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } });

  test('the help lists no keyboard shortcuts', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-help').click();
    await expect(page.getByTestId('help')).toBeVisible();
    await expect(page.getByTestId('help-shortcuts')).toBeHidden();
  });
});
