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
  await page.getByRole('searchbox', { name: 'Search title, artist, instrument' }).fill('flute');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Fixture Melody');

  await list.first().getByTestId('song-delete').click();
  await page.getByTestId('song-delete-confirm').click();
  await expect(page.getByTestId('toast').first()).toContainText('Deleted "Fixture Melody"');
  await page.reload();
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('Fixture Riff');
});

test('a file no plugin can read is refused with a message', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'notes.xyz', mimeType: '', buffer: Buffer.from('hello') });
  await expect(page.getByTestId('toast').first()).toContainText('cannot open "notes.xyz"');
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
