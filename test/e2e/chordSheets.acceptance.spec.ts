import { expect, test } from '@playwright/test';

/**
 * Acceptance of chord sheets (MASTERPLAN 8, P4), on the production build with the network off, on a phone-sized
 * screen: a text tab copied from somewhere is pasted into the library from the clipboard, transposed, scrolled by
 * itself, and on stage a foot pedal (it sends Page Down / arrow keys) turns the pages. The song is our own.
 */
const VERSE = 'G            C          D           G\nWalk along the harbour wall tonight\n';
const TEXT_TAB = [
  'Harbour Lights – The Fixture Band',
  '',
  '[Intro]',
  'e|-----3-----2-----0-----|',
  'B|---0-----3-----1-------|',
  'G|-0-----0-----0---------|',
  '',
  ...Array.from({ length: 6 }, (_, i) => `[Verse ${i + 1}]\n${VERSE}${VERSE}`),
  '[Chorus]',
  'Em           C          G         D',
  'Lights are low and the boats come home',
].join('\n');

test('offline: a pasted text tab is transposed, scrolls by itself, and the pedal turns the pages on stage', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.goto('/library');

  // copied from a website, pasted into the library
  await page.evaluate((text) => navigator.clipboard.writeText(text), TEXT_TAB);
  await page.getByTestId('library-paste').click();
  await page.getByTestId('library-paste-text').focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(page.getByTestId('library-paste-text')).toHaveValue(TEXT_TAB);
  await page.getByTestId('library-paste-add').click();
  const card = page.getByTestId('library-list').getByRole('listitem').first();
  await expect(card).toContainText('Harbour Lights');
  await card.getByRole('button', { name: 'Chords' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Harbour Lights');
  await expect(page.getByTestId('chord-sheet-tab')).toContainText('e|-----3-----2-----0-----|');

  // transposed two semitones up: G C D → A D E, kept for the song
  const chords = page.getByTestId('chord-sheet-chord');
  await expect(chords.first()).toHaveText('G');
  await page.getByTestId('transpose-up').click();
  await page.getByTestId('transpose-up').click();
  await expect(chords.first()).toHaveText('A');
  await expect(page.getByTestId('chord-sheet-lines')).toContainText('F♯m');

  // on paper: the sheet without the tools
  await page.emulateMedia({ media: 'print' });
  await expect(chords.first()).toBeVisible();
  for (const id of ['chord-sheet-print', 'chord-sheet-tools', 'autoscroll']) {
    await expect(page.getByTestId(id)).toBeHidden();
  }
  await page.emulateMedia({ media: 'screen' });
  await page.reload();
  await expect(chords.first()).toHaveText('A');

  // autoscroll runs, a touch pauses it
  const scrollY = () => page.evaluate(() => window.scrollY);
  const autoscroll = page.getByTestId('autoscroll');
  await autoscroll.click();
  await expect.poll(scrollY).toBeGreaterThan(30);
  await page.getByTestId('chord-sheet-lines').dispatchEvent('pointerdown');
  await expect(autoscroll).toHaveAttribute('aria-pressed', 'false');

  // on stage the pedal turns the pages forward and back
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByTestId('stage').click();
  await expect(page.getByTestId('chord-sheet-tools')).toHaveCount(0);
  await page.keyboard.press('PageDown');
  await expect.poll(scrollY).toBeGreaterThan(400);
  const turned = await scrollY();
  await page.keyboard.press('PageDown');
  await expect.poll(scrollY).toBeGreaterThan(turned + 300);
  await page.keyboard.press('PageUp');
  await expect.poll(scrollY).toBeLessThan(turned + 300);
  await expect(chords.first()).toHaveText('A');
});
