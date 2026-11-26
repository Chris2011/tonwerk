import { expect, test } from '@playwright/test';

// Content comes from the example plugin (dev builds): one unit with two `choice` exercises.
test('a unit is played exercise by exercise; points, streak and the finished unit are kept', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-learn-path.open').click();
  await expect(page).toHaveURL(/\/learn-path$/);
  await expect(page.getByTestId('learn-xp')).toHaveText('⭐ 0 points');
  await page.getByTestId('learn-path-example.notes').getByTestId('learn-unit-note-names').click();

  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 1 of 2');
  await page.getByTestId('choice-C').click();
  await expect(page.getByTestId('choice-feedback')).toHaveText('Not quite – try another one.');
  await expect(page.getByTestId('exercise-next')).toBeHidden();
  await page.getByTestId('choice-D').click();
  await expect(page.getByTestId('choice-feedback')).toHaveText('✓ Right!');
  await page.getByTestId('exercise-next').click();

  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 2 of 2');
  await page.getByTestId('choice-F').click();
  await page.getByTestId('exercise-next').click();

  await expect(page.getByTestId('learn-result-xp')).toHaveText('⭐ +20 points');
  await page.getByTestId('learn-back').click();
  await page.reload();
  await expect(page.getByTestId('learn-xp')).toHaveText('⭐ 20 points');
  await expect(page.getByTestId('learn-streak')).toHaveText('🔥 1 day in a row');
  await expect(page.getByTestId('learn-unit-note-names')).toHaveText('Again');
});
