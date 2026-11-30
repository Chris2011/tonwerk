import { expect, test } from '@playwright/test';

test('the FAQ opens from the help, groups the answers by plugin, searches them and opens one from a link', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-help').click();
  await page.getByTestId('help-command-faq.open').click();
  await expect(page).toHaveURL(/\/faq$/);
  const faq = page.getByTestId('faq');
  await expect(faq.getByRole('heading', { level: 2 }).first()).toHaveText('General');
  await expect(faq).toContainText('Does Tonwerk work without internet?');
  await expect(faq.getByRole('heading', { name: 'Tuner' })).toBeVisible();

  // a search keeps the matching questions and opens their answers
  await page.getByTestId('faq-search').fill('drop d');
  await expect(page.getByTestId('faq-entry')).toHaveCount(1);
  await expect(page.getByTestId('faq-entry')).toContainText('concert pitch');

  // a link from elsewhere opens its question and scrolls to it
  await page.goto('/');
  await page.goto('/faq#tuner.mic');
  await expect(page.locator('[id="tuner.mic"]')).toBeInViewport();
  await expect(page.locator('[id="tuner.mic"] details')).toHaveAttribute('open', '');
  await expect(page.locator('[id="faq.offline"] details')).not.toHaveAttribute('open', '');
});
