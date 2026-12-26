import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/**
 * Acceptance of the tab player (MASTERPLAN 7.3), on the production build and with the network off: every song format
 * opens and plays, a track can be hidden, a loop plays. The song files are our own (`scripts/make-format-fixtures.mjs`).
 */

/** Opens Tonwerk once online so the service worker keeps it, then cuts the network. */
async function goOffline(page: Page, context: BrowserContext) {
  await page.goto('/');
  // The worker becomes active only after it has cached everything.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.reload();
}

async function addSong(page: Page, file: string) {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(file);
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(1);
  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('tab-player-sheet').locator('svg').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
}

const FORMATS = [
  ['Guitar Pro 7', 'test/fixtures/guitarpro/riff.gp'],
  ['Guitar Pro 5', 'test/fixtures/guitarpro/riff.gp5'],
  ['Guitar Pro 6 (GPX)', 'test/fixtures/guitarpro/riff.gpx'],
  ['MusicXML', 'test/fixtures/musicxml/melody.musicxml'],
  ['MIDI', 'test/fixtures/midi/riff.mid'],
  ['MuseScore', 'test/fixtures/musescore/band.mscz'],
  ['TuxGuitar', 'test/fixtures/tuxguitar/riff.tg'],
  ['TuxGuitar 1.5', 'test/fixtures/tuxguitar/riff-v15.tg'],
  ['Power Tab', 'test/fixtures/powertab/riff.ptb'],
  ['ABC', 'test/fixtures/abc/morning.abc'],
  ['LilyPond', 'test/fixtures/lilypond/fx.ly'],
  ['MEI', 'test/fixtures/mei/band.mei'],
  ['LMMS', 'test/fixtures/lmms/band.mmp'],
  ['Capella', 'test/fixtures/capella/morning.capx'],
  ['SoundCraft', 'test/fixtures/soundcraft/band.scraft'],
] as const;

for (const [format, file] of FORMATS) {
  test(`offline: a ${format} song opens and plays`, async ({ page, context }) => {
    await goOffline(page, context);
    await addSong(page, file);
    const play = page.getByTestId('tab-player-play');
    await play.click();
    await expect(play).toContainText('Pause');
    await play.click();
    await expect(play).toContainText('Play');
  });
}

test('offline: a track is hidden and a one-bar loop keeps playing', async ({ page, context }) => {
  await goOffline(page, context);
  await addSong(page, 'test/fixtures/alphatex/band.atex');
  await page.getByTestId('mode-pro').click();
  const sheet = page.getByTestId('tab-player-sheet');
  await page.getByRole('button', { name: 'Hide Low' }).click();
  await expect(sheet).not.toContainText('Low');

  const loop = page.getByTestId('practice-loop');
  await loop.click();
  // "3" is a fret number in the first bar: first and last bar of the loop are the same.
  await sheet.locator('text', { hasText: /^3$/ }).first().click();
  await sheet.locator('text', { hasText: /^3$/ }).first().click();
  await expect(loop).toContainText('Looping bars 1–1');

  // The song lasts under five seconds; still playing after seven means the loop came round.
  const play = page.getByTestId('tab-player-play');
  await play.click();
  await page.waitForTimeout(7000);
  await expect(play).toContainText('Pause');
});
