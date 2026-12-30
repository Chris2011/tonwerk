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
  await expect(page.getByTestId('toast').filter({ hasText: 'could not be loaded' })).toBeVisible();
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

test('free songs: string quartets on their own', async ({ page }) => {
  await page.goto('/source-openscore');
  await page.getByTestId('free-songs-kind').selectOption('strings');
  const songs = page.getByTestId('free-songs-list').getByRole('listitem');
  await expect(songs.first()).toContainText('Joseph Haydn');
  await page.getByTestId('free-songs-search').fill('dvorak american');
  await expect(songs).toHaveCount(1);
});

test('free songs: guitar pieces, with the licence, open like any song', async ({ page }) => {
  await page.route('https://raw.githubusercontent.com/**', (route) => route.fulfill({ path: 'test/fixtures/lilypond/band.ly' }));
  await page.goto('/source-openscore');
  await page.getByTestId('free-songs-kind').selectOption('guitar');
  const first = page.getByTestId('free-songs-list').getByRole('listitem').first();
  await expect(first).toContainText('Spanish Romance');
  await expect(first).toContainText('jeff covey · CC BY-SA 4.0');
  await first.getByTestId('free-songs-play').click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
});

test('free songs: pieces for other instruments', async ({ page }) => {
  await page.goto('/source-openscore');
  await page.getByTestId('free-songs-kind').selectOption('organ');
  await expect(page.getByTestId('free-songs-list').getByRole('listitem').first()).toContainText('Toccata and Fugue');
});

test('free songs: well-known songs with chords open like any song', async ({ page }) => {
  // as the University of Virginia answers: any page may ask
  await page.route('https://dataverse.lib.virginia.edu/**', (route) =>
    route.fulfill({ path: 'test/fixtures/musicxml/melody.musicxml', headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/source-openscore');
  await page.getByTestId('free-songs-kind').selectOption('song');
  const first = page.getByTestId('free-songs-list').getByRole('listitem').first();
  await expect(first).toContainText('Silent Night');
  await first.getByTestId('free-songs-play').click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
});
