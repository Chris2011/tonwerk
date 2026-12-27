import { expect, test } from '@playwright/test';
import { stored } from './stored';

test('my progress: the daily goal, practice time from an open lesson, and the paths', async ({ page }) => {
  // A fake clock: practice time is counted every 10 s, the test does not wait real minutes.
  await page.clock.install();
  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-progress.open').click();
  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.getByTestId('progress-today-minutes')).toHaveText('0 of 10 minutes');
  await expect(page.getByTestId('progress-path-learn-piano.treble')).toContainText('0 of 1 units');

  // A smaller goal, kept after a reload.
  await page.getByTestId('progress-goal-5').click();
  await expect(page.getByTestId('progress-today-minutes')).toHaveText('0 of 5 minutes');

  // A minute with a lesson open counts today, once it is stored.
  await page.goto('/learn-path/learn-piano.treble/c-to-g');
  await expect(page.getByTestId('learn-progress')).toBeVisible();
  // Jump from count to count: `runFor` would draw every frame of the minute, up to a minute on CI.
  const practised = async () => {
    await page.clock.fastForward(10_000);
    const progress = (await stored(page, ['learn-path', 'progress'])) as { seconds: Record<string, number> } | undefined;
    return Object.values(progress?.seconds ?? {})[0] ?? 0;
  };
  await expect.poll(practised).toBeGreaterThanOrEqual(60);
  await page.goto('/progress');
  await expect(page.getByTestId('progress-today-minutes')).toHaveText('1 of 5 minutes');
  await expect(page.getByTestId('week-chart').locator('[data-minutes="1"]')).toHaveCount(1);
});
