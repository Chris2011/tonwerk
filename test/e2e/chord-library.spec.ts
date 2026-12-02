import { expect, test } from '@playwright/test';

test('the chord library shows generated shapes, for each instrument, and the notes on a piano', async ({ page }) => {
  await page.goto('/chord-library/Am');
  await expect(page.getByTestId('chord-name')).toHaveText('Am');
  await expect(page.getByTestId('chord-notes')).toHaveText('Notes: A C E');
  const shapes = page.getByTestId('chord-shapes').getByRole('img');
  await expect(shapes.first()).toHaveAccessibleName('Am, strings from low to high: x 0 2 2 1 0');

  await page.getByTestId('chord-instrument-ukulele').click();
  await expect(shapes.first()).toHaveAccessibleName('Am, strings from low to high: 2 0 0 0');

  await page.getByTestId('chord-type').selectOption('m7');
  await expect(page).toHaveURL(/\/chord-library\/Am7$/);
  await expect(page.getByTestId('chord-notes')).toHaveText('Notes: A C E G');
  await page.getByTestId('chord-root').selectOption('D');
  await expect(page.getByTestId('chord-name')).toHaveText('Dm7');

  // the instrument is kept
  await page.reload();
  await expect(page.getByTestId('chord-instrument-ukulele')).toHaveAttribute('aria-checked', 'true');
});
