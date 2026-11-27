import { expect, test, type Page } from '@playwright/test';

async function addSongs(page: Page, files: string[]) {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(files);
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(files.length);
}

test('a song from the library opens in the tab player, plays and pauses', async ({ page }) => {
  await addSongs(page, ['test/fixtures/guitarpro/riff.gp']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play' }).click();
  await expect(page).toHaveURL(/\/tab-player\/.+/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture Riff');
  await expect(page.getByTestId('tab-player-sheet').locator('svg').first()).toBeVisible();

  const play = page.getByTestId('tab-player-play');
  await expect(play).toBeEnabled({ timeout: 15_000 });
  await play.click();
  await expect(play).toContainText('Pause');
  await play.click();
  await expect(play).toContainText('Play');

  // Simple mode shows tab only; pro mode offers notation and the layout.
  await expect(page.getByTestId('display-both')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('display-both').click();
  await expect(page.getByTestId('display-both')).toHaveAttribute('aria-checked', 'true');
});

test('a song the player cannot show yet says so', async ({ page }) => {
  await addSongs(page, ['test/fixtures/midi/riff.mid']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play' }).click();
  await expect(page.getByTestId('tab-player-error')).toContainText('cannot show "riff.mid" yet');
});
