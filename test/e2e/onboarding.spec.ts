import { expect, test } from '@playwright/test';

test('a new user answers a few questions and gets a Tonwerk that fits', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-onboarding.start').click();
  const wizard = page.getByTestId('onboarding');
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Step 1 of 4');

  await page.getByTestId('onboarding-goal-learn').click();
  await page.getByTestId('onboarding-next').click();
  await page.getByTestId('onboarding-experience-advanced').click();
  await page.getByTestId('onboarding-next').click();

  // The playing hand only matters for guitars; it is kept in place (hidden), so nothing jumps.
  await expect(page.getByTestId('onboarding-hand-left')).toBeHidden();
  await page.getByTestId('onboarding-instrument-piano').click();
  await page.getByTestId('onboarding-next').click();

  await expect(page.getByTestId('onboarding-summary')).toContainText('Pro mode');
  await expect(page.getByTestId('onboarding-summary')).toContainText('Tastenwerk');
  await page.getByTestId('onboarding-next').click();

  // Home page: the assistant is done, guitar things are off, pro mode is on – also after a reload.
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page.getByTestId('tile-onboarding.start')).toHaveCount(0);
  await expect(page.getByTestId('tile-tuner.open')).toHaveCount(0);
  await expect(page.getByTestId('mode-pro')).toHaveAttribute('aria-checked', 'true');

  // Help runs it again.
  await page.keyboard.press('Shift+?');
  await page.getByTestId('help-command-onboarding.start').click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByTestId('onboarding-goal-learn').getByRole('checkbox')).toBeChecked();
});
