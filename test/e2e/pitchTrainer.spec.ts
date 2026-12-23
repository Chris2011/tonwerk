import { expect, test, type Page } from '@playwright/test';
import { fakeSinger, midiOfName } from '../fixtures/singer';

declare global {
  interface Window {
    singer: { sing(midi: number, cents?: number): void; quiet(): void };
  }
}

test.beforeEach(({ page }) => page.addInitScript(fakeSinger));

/** The note asked for, once the app listens (the note it played is over). */
async function asked(page: Page): Promise<number> {
  await expect(page.getByTestId('pitch-hint')).toBeVisible({ timeout: 10_000 });
  return midiOfName((await page.getByTestId('pitch-ask').textContent()) ?? '');
}

const sing = (page: Page, midi: number, cents: number) => page.evaluate(([m, c]) => window.singer.sing(m!, c), [midi, cents]);

test('acceptance: a round of ten notes, eight sung right and two wrong', async ({ page }) => {
  // two misses wait the full ten seconds each
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-pitch-trainer.open').click();
  await expect(page).toHaveURL(/\/pitch-trainer$/);
  await page.getByTestId('pitch-level-note').click();
  await page.getByTestId('pitch-start').click();

  for (let n = 1; n <= 10; n++) {
    await expect(page.getByTestId('pitch-task')).toContainText(`Note ${n} of 10`);
    const note = await asked(page);
    const wrong = n > 8;
    // right: a little off, as a voice is; wrong: clearly off, the whole time
    await sing(page, note, wrong ? 80 : 12);
    if (n < 10) {
      await expect(page.getByTestId('pitch-task')).toContainText(`Note ${n + 1} of 10`, { timeout: 15_000 });
      await expect(page.getByTestId('pitch-last')).toHaveText(wrong ? 'Missed – 80 cents off at the end.' : 'Hit!');
    }
    await page.evaluate(() => window.singer.quiet());
  }
  await expect(page.getByTestId('pitch-done')).toHaveText('8 of 10 hit.', { timeout: 15_000 });
  await expect(page.getByTestId('pitch-start')).toHaveText('Another round');
});

test('any octave: a deep voice sings the note an octave lower, and it counts', async ({ page }) => {
  await page.goto('/pitch-trainer');
  await page.getByTestId('pitch-level-octave').click();
  await page.getByTestId('pitch-start').click();
  await expect(page.getByTestId('pitch-ask')).toContainText('in any octave');
  const note = await asked(page);
  await sing(page, note - 12, -10);
  await expect(page.getByTestId('pitch-task')).toContainText('Note 2 of 10', { timeout: 15_000 });
  await expect(page.getByTestId('pitch-last')).toHaveText('Hit!');
  await page.getByTestId('pitch-stop').click();
});
