import { expect, test } from '@playwright/test';

test('free songs: found without the internet, one tap puts one into the library and plays it', async ({ page }) => {
  const asked: string[] = [];
  // the scores are on GitHub: tests bring one of their own
  await page.route('https://raw.githubusercontent.com/**', async (route) => {
    asked.push(route.request().url());
    await (asked.length === 1 ? route.abort() : route.fulfill({ path: 'test/fixtures/musicxml/melody.musicxml' }));
  });
  await page.goto('/library');
  await page.getByTestId('library-source-openscore').click();
  const songs = page.getByTestId('free-songs-list').getByRole('listitem');
  await expect(songs.first()).toContainText('Ave Maria');
  await page.getByTestId('free-songs-search').fill('goethe heidenroslein schubert');
  await expect(songs).toHaveCount(1);
  expect(asked).toEqual([]);

  // no connection: a message, nothing added
  await page.getByTestId('free-songs-play').click();
  await expect(page.getByTestId('toast').first()).toContainText('could not be loaded');
  await page.getByTestId('free-songs-play').click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
  expect(asked[1]).toContain('lc30321236.mxl');

  // the next time it comes from the library
  await page.goto('/source-openscore');
  await page.getByTestId('free-songs-search').fill('goethe heidenroslein schubert');
  await expect(songs.first()).toContainText('In your library');
  await page.getByTestId('free-songs-play').click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
  expect(asked).toHaveLength(2);
});
