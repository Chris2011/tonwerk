import { expect, test } from '@playwright/test';

test('a guide from the help leads to its page, points at the control and walks through its steps', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-help').click();
  await page.getByTestId('help-guide-library.addSong').click();

  await expect(page).toHaveURL(/\/library$/);
  const tour = page.getByTestId('tour');
  await expect(tour).toContainText('Step 1 of 3');
  await expect(tour).toContainText('Add a song');
  // the spotlight sits on the button
  const button = await page.locator('[data-tour="library-add"]').boundingBox();
  await expect(async () => {
    const spot = await page.locator('.ring-primary').boundingBox();
    expect(Math.abs(spot!.x + 6 - button!.x)).toBeLessThan(3);
    expect(Math.abs(spot!.y + 6 - button!.y)).toBeLessThan(3);
  }).toPass();

  await page.getByTestId('tour-next').click();
  await expect(tour).toContainText('Play it');
  await page.getByTestId('tour-next').click();
  await expect(tour).toContainText('In the player');
  await page.getByTestId('tour-next').click();
  await expect(tour).toBeHidden();
});

test('the help search finds a guide and starts it – on a phone too', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByTestId('open-help').click();
  await page.getByTestId('help-question').fill('How do I set a daily goal?');
  const answer = page.getByTestId('help-answer').first();
  await expect(answer).toContainText('Guide');
  await expect(answer).toContainText('Set a daily goal');
  await answer.getByTestId('help-answer-action').click();
  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.getByTestId('tour')).toContainText('Your daily goal');
  const goal = await page.locator('[data-tour="progress-goal"]').boundingBox();
  await expect(async () => {
    const spot = await page.locator('.ring-primary').boundingBox();
    expect(Math.abs(spot!.y + 6 - goal!.y)).toBeLessThan(3);
  }).toPass();
});
