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

test('after errors Taktilo looks thoughtful, explains them on request and offers the page’s guide', async ({ page }) => {
  await page.goto('/library');
  const button = page.getByTestId('taktilo-button');
  await expect(button).toHaveAttribute('aria-label', 'Taktilo – open help');
  const addUnknownFile = async () => {
    const chooser = page.waitForEvent('filechooser');
    await page.getByTestId('library-add').click();
    await (await chooser).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a song') });
  };
  await addUnknownFile();
  // he never opens by himself, he only looks thoughtful
  await expect(button).toHaveAttribute('aria-label', /something went wrong/);
  await expect(page.getByTestId('taktilo-bubble')).toHaveCount(0);

  await button.click();
  await expect(page.getByTestId('taktilo-error')).toContainText('notes.txt');
  await expect(page.getByTestId('taktilo-faq').first()).toBeVisible();
  await expect(button).toHaveAttribute('aria-label', "Close Taktilo's bubble");
  await page.keyboard.press('Escape');
  await expect(button).toHaveAttribute('aria-label', 'Taktilo – open help');

  await addUnknownFile();
  await button.click();
  await expect(page.getByTestId('taktilo-bubble')).toContainText('several times');
  await page.getByTestId('taktilo-tour').click();
  await expect(page.getByTestId('tour')).toBeVisible();
});
