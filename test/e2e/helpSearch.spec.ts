import { expect, test } from '@playwright/test';

test('the help answers a question from the FAQ, the glossary, tours and commands, and leads on', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('open-help').click();
  const question = page.getByTestId('help-question');

  await question.fill('How do I tune to Drop D?');
  const first = page.getByTestId('help-answer').first();
  await expect(first).toContainText('FAQ');
  await expect(first).toContainText('How do I tune to Drop D or another tuning?');
  await expect(page.getByTestId('help-answers')).toContainText('Glossary');
  await first.getByTestId('help-answer-action').click();
  await expect(page).toHaveURL(/\/faq#tuner\.otherTuning$/);
  await expect(page.locator('[id="tuner.otherTuning"] details')).toHaveAttribute('open', '');

  // a tour of another page: "Show me" goes there and starts it
  await page.getByTestId('open-help').click();
  await question.fill('peg turns green');
  const tour = page.getByTestId('help-answer').filter({ hasText: 'Tour' }).first();
  await expect(tour).toContainText('Your instrument');
  await tour.getByTestId('help-answer-action').click();
  await expect(page).toHaveURL(/\/tuner$/);
  await expect(page.getByTestId('tour')).toBeVisible();

  // nothing found
  await page.keyboard.press('Escape');
  await page.getByTestId('open-help').click();
  await question.fill('xylophone quantum');
  await expect(page.getByTestId('help-answers')).toContainText('No answer found');
});
