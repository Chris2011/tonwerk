import { expect, test } from '@playwright/test';

test('patterns play while they are written, and become a song', async ({ page }) => {
  await page.goto('/live-coding');
  const text = page.getByTestId('live-text');
  await expect(text).toHaveValue(/drums: kick hihat snare hihat/);
  await page.getByTestId('live-play').click();
  await expect(page.getByTestId('live-bar')).toHaveText('Bar 2', { timeout: 20_000 });

  // a mistake is told; the music goes on
  await text.fill('drums: kick snare\npiano: c h');
  await expect(page.getByTestId('live-problems')).toContainText('Line 2');
  await expect(page.getByTestId('live-play')).toContainText('Stop');
  await text.fill('drums: kick snare\npiano: c e');
  await expect(page.getByTestId('live-problems').getByRole('button')).toHaveCount(0);
  await expect(page.getByTestId('live-bar')).toBeVisible();
  await page.getByTestId('live-play').click();
  await expect(page.getByTestId('live-bar')).toHaveCount(0);

  // suggestions: Tab takes the first, Enter stays a new line until one is chosen
  await text.fill('');
  await text.pressSequentially('drums: ki');
  await expect(page.getByTestId('code-hints').getByRole('option')).toHaveText(['kickbass drum']);
  await text.press('Tab');
  await expect(text).toHaveValue('drums: kick');
  await text.pressSequentially(' .');
  await text.press('ArrowDown');
  await text.press('ArrowDown');
  await text.press('Enter');
  await expect(text).toHaveValue('drums: kick .slow 2');
  await expect(page.getByTestId('code-hints')).toHaveCount(0);
  await text.fill('drums: kick snare\npiano: c e');

  // an example takes its place, and gives it back
  await page.getByTestId('live-example-dance').click();
  await expect(text).toHaveValue(/tempo: 124/);
  await page.getByTestId('live-back').click();
  await expect(text).toHaveValue('drums: kick snare\npiano: c e');

  await page.getByTestId('live-add').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  await expect(page.getByTestId('studio-tracks')).toContainText('Drums');
  await expect(page.getByTestId('studio-tracks')).toContainText('Piano');

  // with that song: both start and stop as one, and what is heard goes into it
  await page.goBack();
  await page.getByTestId('live-with-song').getByRole('switch').check();
  await text.fill('bass: c g');
  await page.getByTestId('live-play').click();
  await expect(page.getByTestId('live-bar')).toHaveText('Bar 2', { timeout: 20_000 });
  await page.getByTestId('live-play').click();
  await expect(page.getByTestId('live-bar')).toHaveCount(0);
  await page.getByTestId('live-add').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(3);
});
