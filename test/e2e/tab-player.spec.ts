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
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page).toHaveURL(/\/tab-player\/.+/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture Riff');
  await expect(page.getByTestId('tab-player-sheet').locator('svg').first()).toBeVisible({ timeout: 15_000 });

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

test('prints the whole song at the width of paper, and nothing else', async ({ page }) => {
  await page.addInitScript(() => (window.print = () => document.documentElement.setAttribute('data-printed', document.title)));
  await addSongs(page, ['test/fixtures/guitarpro/riff.gp']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByTestId('tab-player-print').click();
  await expect(page.locator('html')).toHaveAttribute('data-printed', /^Fixture Riff/, { timeout: 15_000 });
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-print] svg').first()).toBeVisible();
  await expect(page.locator('#app')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('[data-print]')).toHaveCount(0);
  await expect(page.getByTestId('tab-player-play')).toBeVisible();
});

test('a MIDI song shows as notation and plays', async ({ page }) => {
  await addSongs(page, ['test/fixtures/midi/riff.mid']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('tab-player-error')).toHaveCount(0);
  await expect(page.getByTestId('tab-player-sheet').locator('svg').first()).toBeVisible({ timeout: 15_000 });
  const play = page.getByTestId('tab-player-play');
  await expect(play).toBeEnabled({ timeout: 15_000 });
  await play.click();
  await expect(play).toContainText('Pause');
});

test('pro mode lists the tracks: hiding one is kept per song, the last visible one stays', async ({ page }) => {
  await addSongs(page, ['test/fixtures/alphatex/band.atex']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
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
  await expect(page.getByTestId('toast').filter({ hasText: 'One track must stay visible' })).toBeVisible();
  await page.getByRole('button', { name: 'Mute Lead' }).click();

  await page.reload();
  await expect(page.getByRole('button', { name: 'Hide Low' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Mute Lead' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Hide Lead' })).toHaveAttribute('aria-pressed', 'false');
});

test('pro mode practice tools: a slower tempo, and a loop set by tapping two bars', async ({ page }) => {
  await addSongs(page, ['test/fixtures/guitarpro/riff.gp']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('practice')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();

  await page.getByRole('slider', { name: 'Playback tempo' }).fill('60');
  await expect(page.getByTestId('practice-speed')).toHaveText('Tempo 60 %');

  const loop = page.getByTestId('practice-loop');
  await loop.click();
  await expect(loop).toContainText('Tap the first bar');
  // Tab numbers are text in alphaTab's drawing: "5" is in bar 1, "x" (a dead note) in bar 2.
  const sheet = page.getByTestId('tab-player-sheet');
  await sheet.locator('text', { hasText: /^x$/ }).first().click();
  await expect(loop).toContainText('now the last bar');
  await sheet.locator('text', { hasText: /^5$/ }).first().click();
  await expect(loop).toContainText('Looping bars 1–2');
  await loop.click();
  await expect(loop).toHaveText(/Loop bars$/);
});

test('lines are named at the start of each system; pro mode adds note names to the tab', async ({ page }) => {
  await addSongs(page, ['test/fixtures/guitarpro/riff.gp']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  const labels = page.getByTestId('sheet-labels');
  await expect(labels.locator('[data-kind="line"]')).toHaveText(['E', 'B', 'G', 'D', 'A', 'E']);
  await expect(labels.locator('[data-kind="note"]')).toHaveCount(0);

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('note-names').getByRole('switch').check();
  await expect(labels.locator('[data-kind="note"]').first()).toHaveText('E');
  await page.getByTestId('line-names').getByRole('switch').uncheck();
  await expect(labels.locator('[data-kind="line"]')).toHaveCount(0);
});

test('the fretboard under the player shows the notes as they sound', async ({ page }) => {
  await addSongs(page, ['test/fixtures/guitarpro/riff.gp']);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  const fretboard = page.getByTestId('fretboard');
  await expect(fretboard.getByRole('img', { name: 'Fretboard, nothing playing' })).toBeVisible();

  const play = page.getByTestId('tab-player-play');
  await expect(play).toBeEnabled({ timeout: 15_000 });
  await play.click();
  await expect(fretboard.getByTestId('fretboard-note').first()).toBeVisible();
  await expect(fretboard.getByRole('img')).toHaveAccessibleName(/on string 6, fret 0/);
});
