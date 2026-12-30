import { expect, test } from '@playwright/test';

test('the song library keeps added songs, finds them and deletes them', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-library.open').click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByTestId('library')).toContainText('No songs yet');

  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(['test/fixtures/guitarpro/riff.gp', 'test/fixtures/musicxml/melody.musicxml']);
  const list = page.getByTestId('library-list').getByRole('listitem');
  await expect(list).toHaveCount(2);
  await expect(list.first()).toContainText('Fixture Melody');
  await expect(list.last()).toContainText('Fixture Riff');
  await expect(list.last()).toContainText('Guitar');

  await page.reload();
  await expect(list).toHaveCount(2);
  await page.getByRole('searchbox', { name: 'Search title, artist, tag, lyrics' }).fill('flute');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Fixture Melody');

  await list.first().getByTestId('song-delete').click();
  await page.getByTestId('song-delete-confirm').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Deleted "Fixture Melody"' })).toBeVisible();
  await page.reload();
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Fixture Riff');
});

test('save as: simple mode names the program, pro mode every format – the copy is downloaded, the song stays', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(['test/fixtures/guitarpro/riff.gp5']);
  const song = page.getByTestId('library-list').getByRole('listitem');
  await song.getByTestId('song-save-as').click();
  await expect(page.getByTestId('song-save-guitar-pro')).toHaveText('For Guitar Pro');
  await expect(page.getByTestId('song-save-musicxml')).toHaveText('For other notation programs (MusicXML)');
  await expect(page.getByTestId('song-save-musescore')).toHaveText('For MuseScore');
  await expect(page.getByTestId('song-save-alphatex')).toHaveCount(0);
  const gp = page.waitForEvent('download');
  await page.getByTestId('song-save-guitar-pro').click();
  expect((await gp).suggestedFilename()).toBe('Fixture Riff.gp');
  await expect(page.getByTestId('toast').filter({ hasText: 'Fixture Riff.gp is in your downloads' })).toBeVisible();

  await page.getByTestId('mode-pro').click();
  await song.getByTestId('song-save-as').click();
  await expect(page.getByTestId('song-save-alphatex')).toBeVisible();
  const gp5 = page.waitForEvent('download');
  await page.getByTestId('song-save-guitar-pro-5').click();
  expect((await gp5).suggestedFilename()).toBe('Fixture Riff.gp5');
  await song.getByTestId('song-save-as').click();
  const midi = page.waitForEvent('download');
  await page.getByTestId('song-save-midi').click();
  expect((await midi).suggestedFilename()).toBe('Fixture Riff.mid');
  await song.getByTestId('song-save-as').click();
  const xml = page.waitForEvent('download');
  await page.getByTestId('song-save-musicxml').click();
  expect((await xml).suggestedFilename()).toBe('Fixture Riff.musicxml');
  await song.getByTestId('song-save-as').click();
  const mscz = page.waitForEvent('download');
  await page.getByTestId('song-save-musescore').click();
  expect((await mscz).suggestedFilename()).toBe('Fixture Riff.mscz');
  await expect(song).toHaveCount(1);
});

test('a song opens in the studio as tracks to edit, the same copy the next time', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/guitarpro/riff.gp5');
  await page.getByTestId('song-studio').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  await expect(page.getByTestId('studio-tracks').getByRole('listitem').first()).toContainText('Guitar');
  await page.goto('/library');
  await page.getByTestId('song-studio').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  await page.goto('/studio');
  await expect(page.getByTestId('studio-open')).toHaveCount(1);
});

test('a file no plugin can read is refused with a message', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'notes.xyz', mimeType: '', buffer: Buffer.from('hello') });
  await expect(page.getByTestId('toast').filter({ hasText: 'cannot open "notes.xyz"' })).toBeVisible();
  await expect(page.getByTestId('library')).toContainText('No songs yet');
});

test('a ChordPro chord sheet goes into the library with its title and artist', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  const list = page.getByTestId('library-list').getByRole('listitem');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Lantern on the Hill');
  await expect(list.first()).toContainText('The Fixture Band');
});

test('a pasted text tab goes into the library with its title', async ({ page }) => {
  await page.goto('/library');
  await page.getByTestId('library-paste').click();
  await page.getByTestId('library-paste-text').fill('Paper Boats – The Fixture Band\n\nG        D\nFold the page in two\n');
  await page.getByTestId('library-paste-add').click();
  const list = page.getByTestId('library-list').getByRole('listitem');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Paper Boats');
  await expect(list.first()).toContainText('The Fixture Band');
});

test('a pasted ABC tune goes into the library as a tune and plays in the tab player', async ({ page }) => {
  await page.goto('/library');
  await page.getByTestId('library-paste').click();
  await page.getByTestId('library-paste-text').fill('X:1\nT:Pasted Reel\nM:4/4\nL:1/8\nK:D\n"D"DFAd fdAF|"G"GBdg "A"fedc|\n');
  await page.getByTestId('library-paste-add').click();
  const song = page.getByTestId('library-list').getByRole('listitem');
  await expect(song).toContainText('Pasted Reel');
  await song.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('tab-player-sheet').locator('svg').first()).toBeVisible({ timeout: 15_000 });
});

test('a chord sheet opens with its chords over the lyrics, not in the tab player', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  const card = page.getByTestId('library-list').getByRole('listitem').first();
  await expect(card.getByRole('button', { name: 'Play', exact: true })).toHaveCount(0);
  await card.getByRole('button', { name: 'Chords' }).click();

  await expect(page).toHaveURL(/\/chord-sheets\/.+/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lantern on the Hill');
  await expect(page.getByTestId('capo-select')).toHaveValue('2');
  await expect(page.getByTestId('chord-sheet-key')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: 'Verse 1' })).toBeVisible();
  await expect(page.getByTestId('chord-sheet-line').first()).toContainText('Light the lantern');
  await expect(page.getByTestId('chord-sheet-chord').first()).toHaveText('Am');
  await expect(page.getByTestId('chord-sheet-tab')).toContainText('e|-----0---------|');

  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('chord-sheet-key')).toHaveText('Key: Am');
});

test('a chord sheet transposes, suggests the easiest capo, simplifies – and keeps it for the song', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  await page.getByTestId('library-list').getByRole('button', { name: 'Chords' }).click();
  const chords = page.getByTestId('chord-sheet-chord');
  await expect(chords.first()).toHaveText('Am');
  await expect(page.getByTestId('capo-suggest')).toBeHidden();

  // up a semitone: Am becomes B♭m (spelled as that key has it); capo 3 gives the old shapes back
  await page.getByTestId('transpose-up').click();
  await expect(page.getByTestId('transpose-value')).toHaveText('Transpose +1');
  await expect(chords.first()).toHaveText('B♭m');
  await page.getByTestId('capo-suggest').click();
  await expect(page.getByTestId('capo-select')).toHaveValue('3');
  await expect(chords.first()).toHaveText('Am');

  await expect(page.getByTestId('chord-sheet-lines')).toContainText('Dm7');
  await page.getByTestId('simplify').click();
  await expect(page.getByTestId('chord-sheet-lines')).not.toContainText('Dm7');

  await page.reload();
  await expect(page.getByTestId('transpose-value')).toHaveText('Transpose +1');
  await expect(page.getByTestId('capo-select')).toHaveValue('3');
  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('chord-sheet-key')).toHaveText('Key: B♭m');
  await page.getByTestId('spelling-sharp').click();
  await expect(page.getByTestId('chord-sheet-key')).toHaveText('Key: A♯m');
});

test('a chord sheet scrolls by itself; a touch pauses it, and its speed is kept', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  await page.getByTestId('library-list').getByRole('button', { name: 'Chords' }).click();
  await expect(page.getByTestId('chord-sheet-lines')).toBeVisible();

  const scroll = page.getByTestId('autoscroll');
  await scroll.click();
  await expect(scroll).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
  // a touch on the sheet pauses it
  await page.getByTestId('chord-sheet-lines').dispatchEvent('pointerdown');
  await expect(scroll).toHaveAttribute('aria-pressed', 'false');
  const stopped = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.scrollY)).toBe(stopped);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId('speed-up').click();
  await expect(page.getByTestId('speed-value')).toHaveText('Scroll 110 %');
  await page.reload();
  await expect(page.getByTestId('speed-value')).toHaveText('Scroll 110 %');
});

test('stage mode: large text without the tools, the pedal turns pages, Escape leaves it', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 500 });
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  await page.getByTestId('library-list').getByRole('button', { name: 'Chords' }).click();
  await expect(page.getByTestId('chord-sheet-tools')).toBeVisible();

  await page.getByTestId('stage').click();
  await expect(page).toHaveURL(/\?stage=1$/);
  await expect(page.getByTestId('chord-sheet-tools')).toHaveCount(0);
  await expect(page.getByTestId('stage-hint')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('stage')).toHaveAttribute('aria-pressed', 'true');

  // a Bluetooth pedal sends Page Down / arrow keys
  await page.locator('body').click({ position: { x: 5, y: 300 } });
  await page.keyboard.press('PageDown');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
  const turned = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(turned);

  await page.keyboard.press('Escape');
  await expect(page).not.toHaveURL(/stage/);
  await expect(page.getByTestId('chord-sheet-tools')).toBeVisible();
});

test('a setlist: chord sheets in order, played through on stage – the pedal goes on to the next song', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  await page.getByTestId('library-paste').click();
  await page.getByTestId('library-paste-text').fill('Paper Boats – The Fixture Band\n\nG        D\nFold the page in two\n');
  await page.getByTestId('library-paste-add').click();
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(2);

  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-setlists.open').click();
  await page.getByTestId('setlist-name').fill('Friday gig');
  await page.getByTestId('setlist-create').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Friday gig');
  await page.getByTestId('setlist-pick').selectOption({ label: 'Lantern on the Hill – The Fixture Band' });
  await page.getByTestId('setlist-add').click();
  await page.getByTestId('setlist-pick').selectOption({ label: 'Paper Boats – The Fixture Band' });
  await page.getByTestId('setlist-add').click();
  const songs = page.getByTestId('setlist-song');
  await expect(songs).toHaveCount(2);
  await songs.last().getByTestId('song-up').click();
  await expect(songs.first()).toContainText('Paper Boats');
  await page.reload();
  await expect(songs.first()).toContainText('Paper Boats');

  await page.getByTestId('setlist-play').click();
  await expect(page).toHaveURL(/\/chord-sheets\/.+\?stage=1&setlist=.+&at=0$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paper Boats');
  await expect(page.getByTestId('setlist-place')).toHaveText('Friday gig · song 1 of 2');
  // the short song fits on the screen: the pedal goes straight on to the next one
  await page.keyboard.press('PageDown');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lantern on the Hill');
  await expect(page.getByTestId('setlist-place')).toHaveText('Friday gig · song 2 of 2');
  await expect(page.getByTestId('setlist-end')).toBeVisible();
  await page.getByTestId('setlist-previous').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paper Boats');
  await expect(page.getByTestId('setlist-next')).toHaveText('Next: Lantern on the Hill →');
});

test('songs get a star and tags, and the search finds words of the lyrics', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(['test/fixtures/chordpro/lantern.cho', 'test/fixtures/guitarpro/riff.gp']);
  const list = page.getByTestId('library-list').getByRole('listitem');
  await expect(list).toHaveCount(2);
  const lantern = list.filter({ hasText: 'Lantern on the Hill' });

  // the lyrics are searched too
  const search = page.getByTestId('library-search');
  await search.fill('light lantern');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Lantern on the Hill');
  await search.fill('');

  await lantern.getByTestId('song-star').click();
  await expect(lantern.getByTestId('song-star')).toHaveAttribute('aria-pressed', 'true');
  await lantern.getByTestId('song-tags').click();
  await page.getByTestId('song-tags-text').fill('gig, slow');
  await page.getByTestId('song-tags-save').click();
  await expect(lantern.getByTestId('song-tag')).toHaveText(['#gig', '#slow']);

  await page.reload();
  await page.getByTestId('library-favourites').check();
  await expect(list).toHaveCount(1);
  await page.getByTestId('library-favourites').uncheck();
  await expect(list).toHaveCount(2);
  await page.getByTestId('library-tag').filter({ hasText: '#gig' }).click();
  await expect(list).toHaveCount(1);
  await search.fill('slow');
  await expect(list.first()).toContainText('Lantern on the Hill');
});

test('an own note on a chord sheet stays with the song and shows on stage', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  await page.getByTestId('library-list').getByRole('button', { name: 'Chords' }).click();

  await page.getByTestId('note-edit').click();
  await page.getByTestId('note-text').fill('Count in four bars');
  await page.getByTestId('note-save').click();
  await expect(page.getByTestId('sheet-note')).toHaveText('📝 Count in four bars');
  await page.reload();
  await expect(page.getByTestId('sheet-note')).toHaveText('📝 Count in four bars');
  await page.getByTestId('stage').click();
  await expect(page.getByTestId('sheet-note')).toBeVisible();
  await expect(page.getByTestId('note-edit')).toHaveCount(0);
});

test('an empty library offers songs to start with: one tap adds and opens one; a song of your own ends the offer', async ({ page }) => {
  await page.goto('/library');
  const starters = page.getByTestId('library-starters');
  await expect(starters.getByRole('listitem')).toHaveCount(4);
  await page.getByTestId('starter-odeToJoy').click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
  await expect(page.getByTestId('tab-player-play')).toBeInViewport(); // the sheet does not scroll to its cursor before it plays
  await page.goBack();
  const list = page.getByTestId('library-list').getByRole('listitem');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Ode to Joy');
  await expect(starters.getByRole('listitem')).toHaveCount(3);

  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(['test/fixtures/guitarpro/riff.gp']);
  await expect(list).toHaveCount(2);
  await expect(starters).toHaveCount(0);
});

test('the list of formats: asked for in simple mode, always there in pro mode', async ({ page }) => {
  await page.goto('/library');
  await expect(page.getByTestId('library-formats')).toHaveCount(0);
  await page.getByTestId('library-which-files').click();
  await expect(page.getByTestId('library-formats')).toContainText('Guitar Pro');
  await page.reload();
  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('library-formats')).toContainText('Guitar Pro');
});
