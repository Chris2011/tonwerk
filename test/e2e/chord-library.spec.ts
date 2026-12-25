import { expect, test } from '@playwright/test';
import { stored } from './stored';

test('the chord library shows generated shapes, for each instrument, and the notes on a piano', async ({ page }) => {
  await page.goto('/chord-library/Am');
  await expect(page.getByTestId('chord-name')).toHaveText('Am');
  await expect(page.getByTestId('chord-notes')).toHaveText('Notes: A C E');
  const shapes = page.getByTestId('chord-shapes').getByRole('img');
  await expect(shapes.first()).toHaveAccessibleName('Am, strings from low to high: x 0 2 2 1 0');

  await page.getByTestId('chord-instrument-ukulele').click();
  await expect(shapes.first()).toHaveAccessibleName('Am, strings from low to high: 2 0 0 0');

  await page.getByTestId('chord-type').selectOption('m7');
  await expect(page).toHaveURL(/\/chord-library\/Am7$/);
  await expect(page.getByTestId('chord-notes')).toHaveText('Notes: A C E G');
  await page.getByTestId('chord-root').selectOption('D');
  await expect(page.getByTestId('chord-name')).toHaveText('Dm7');

  // the instrument is kept
  await expect.poll(() => stored(page, ['chord-library', 'instrument'])).toBe('ukulele');
  await page.reload();
  await expect(page.getByTestId('chord-instrument-ukulele')).toHaveAttribute('aria-checked', 'true');
});

test('the chord library offers the common kinds first, all of them in pro mode; German writes H', async ({ page }) => {
  await page.goto('/chord-library/Bm');
  const kinds = page.getByTestId('chord-type').getByRole('option');
  await expect(kinds).toHaveText(['B', 'Bm', 'B7', 'Bm7', 'Bmaj7', 'Bsus2', 'Bsus4']);
  await page.getByTestId('mode-pro').click();
  await expect(kinds).toHaveCount(17);
  await page.getByTestId('locale-header').selectOption('de');
  await expect(page.getByTestId('chord-name')).toHaveText('Hm');
  await expect(page.getByTestId('chord-notes')).toContainText('H D F♯');
  await page.goto('/tuner');
  await expect(page.getByTestId('tuner-strings').getByRole('button').nth(4)).toHaveText('H3');
});

test('a chord sheet shows its chords as diagrams, and a tap on a chord shows its shapes', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles('test/fixtures/chordpro/lantern.cho');
  await page.getByTestId('library-list').getByRole('button', { name: 'Chords' }).click();

  const top = page.getByTestId('song-chords').getByRole('listitem');
  await expect(top).toHaveCount(7);
  await expect(top.first()).toContainText('Am');
  await expect(top.first().getByRole('img')).toHaveAccessibleName('Am, strings from low to high: x 0 2 2 1 0');

  await page.getByTestId('chord-sheet-chord').filter({ hasText: /^F$/ }).first().click();
  const dialog = page.getByTestId('chord-dialog');
  await expect(dialog.getByRole('heading')).toHaveText('F');
  await expect(dialog.getByRole('img').first()).toHaveAccessibleName('F, strings from low to high: 1 3 3 2 1 1');
  await dialog.getByTestId('chord-dialog-library').click();
  await expect(page).toHaveURL(/\/chord-library\/F$/);
});
