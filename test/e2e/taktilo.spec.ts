import { expect, test } from '@playwright/test';

test('Taktilo can be met from the help and changes his pose', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-help').click();
  await page.getByTestId('help-command-avatar-guide.open').click();
  await expect(page).toHaveURL(/\/avatar-guide$/);
  const figure = page.getByTestId('avatar-guide').getByTestId('taktilo');
  await expect(figure).toBeVisible();
  await expect(page.getByTestId('avatar-guide')).not.toContainText('needs WebGL');
  await expect(figure).toHaveAttribute('aria-label', 'Taktilo, Waiting');
  await page.getByTestId('avatar-pose-cheering').click();
  await expect(figure).toHaveAttribute('aria-label', 'Taktilo, Cheering');
});

test('Taktilo sits in the corner, opens the help and can be switched off and on again', async ({ page }) => {
  await page.goto('/');
  const button = page.getByTestId('taktilo-button');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  await expect(page.getByTestId('taktilo-bubble')).toContainText("I'm Taktilo");
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('taktilo-bubble')).toBeHidden();

  await button.click();
  await page.getByTestId('taktilo-ask').click();
  await expect(page.getByTestId('help')).toBeVisible();
  await page.keyboard.press('Escape');

  await button.click();
  await page.getByTestId('taktilo-off').click();
  await expect(page.getByTestId('taktilo-corner')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('taktilo-corner')).toHaveCount(0);

  await page.goto('/settings');
  await page.getByTestId('taktilo-shown').click();
  await expect(page.getByTestId('taktilo-corner')).toBeVisible();
});

test('pro mode starts without Taktilo in the corner', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByTestId('taktilo-corner')).toBeVisible();
  await page.getByRole('radio', { name: /Pro/ }).first().check();
  await expect(page.getByTestId('taktilo-corner')).toHaveCount(0);
});
