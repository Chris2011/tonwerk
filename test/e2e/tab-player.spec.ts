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

test('pro mode lists the tracks: hiding one is kept per song, the last visible one stays', async ({ page }) => {
  await addSongs(page, ['test/fixtures/alphatex/band.atex']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play' }).click();
  await expect(page.getByTestId('track-list')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();

  const tracks = page.getByTestId('track-list').getByRole('listitem');
  await expect(tracks).toHaveCount(2);
  await expect(tracks.first()).toContainText('Lead');
  await expect(tracks.first()).toContainText('Guitar');
  await expect(tracks.last()).toContainText('Bass');
  const sheet = page.getByTestId('tab-player-sheet');
  await expect(sheet).toContainText('Low');

  await page.getByRole('button', { name: 'Hide Low' }).click();
  await expect(page.getByRole('button', { name: 'Hide Low' })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet).not.toContainText('Low');
  await page.getByRole('button', { name: 'Hide Lead' }).click();
  await expect(page.getByTestId('toast').first()).toContainText('One track must stay visible');
  await page.getByRole('button', { name: 'Mute Lead' }).click();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Hide Low' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Mute Lead' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Hide Lead' })).toHaveAttribute('aria-pressed', 'false');
});
