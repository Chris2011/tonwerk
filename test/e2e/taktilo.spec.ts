import { expect, test } from '@playwright/test';

test('Taktilo can be met from the help and changes his pose', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-help').click();
  await page.getByTestId('help-command-avatar-guide.open').click();
  await expect(page).toHaveURL(/\/avatar-guide$/);
  const figure = page.getByTestId('taktilo');
  await expect(figure).toBeVisible();
  await expect(page.getByTestId('avatar-guide')).not.toContainText('needs WebGL');
  await expect(figure).toHaveAttribute('aria-label', 'Taktilo, Waiting');
  await page.getByTestId('avatar-pose-cheering').click();
  await expect(figure).toHaveAttribute('aria-label', 'Taktilo, Cheering');
});
