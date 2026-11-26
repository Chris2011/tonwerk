import { expect, test, type Page } from '@playwright/test';

/** A tap on a key: down and up, so the same key can be played again (E, E …). */
async function press(page: Page, midi: number): Promise<void> {
  const key = page.locator(`[data-midi="${midi}"]`).first();
  await key.dispatchEvent('pointerdown');
  await key.dispatchEvent('pointerup');
}
const next = (page: Page) => page.getByTestId('exercise-next').click();

test('piano unit 1: the notes C to G on the screen keyboard, then Ode to Joy in wait mode', async ({ page }) => {
  await page.goto('/learn-path');
  const path = page.getByTestId('learn-path-learn-piano.treble');
  await expect(path).toContainText('Reading notes (treble clef)');
  // The keys sound like a piano: its recordings are loaded as the exercise opens.
  // (Built files have hashed names, so any MP3: on this page only the piano loads recordings.)
  const pianoSample = page.waitForResponse((r) => /\.mp3(\?|$)/.test(r.url()) && r.ok());
  await path.getByTestId('learn-unit-c-to-g').click();
  await pianoSample;

  // Recognise on the keys: C4, E4, G4; by name: D, F.
  for (const midi of [60, 64, 67]) {
    await press(page, midi);
    await next(page);
  }
  for (const letter of ['D', 'F']) {
    await page.getByTestId(`letter-${letter}`).click();
    await next(page);
  }
  // Play E4 and G4.
  for (const midi of [64, 67]) {
    await press(page, midi);
    await next(page);
  }
  // Listen: C4 then G4.
  await page.getByTestId('choice-learn-piano.second').click();
  await next(page);

  // The song waits for the right note: a wrong one does not move it on.
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 9 of 9');
  await press(page, 60);
  await expect(page.getByTestId('exercise-feedback')).toHaveText('Not quite – try again.');
  await expect(page.getByTestId('song-notes').locator('[data-now="true"]')).toHaveText('E');
  for (const midi of [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62]) {
    await press(page, midi);
  }
  await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!');
  await next(page);
  await expect(page.getByTestId('learn-result-xp')).toHaveText('⭐ +90 points');
});

test('guitar unit 1: the open strings are written an octave up, with the string to play', async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('learn-path-learn-guitar.first').getByTestId('learn-unit-open-strings').click();
  await expect(page.getByTestId('play-hint')).toHaveText('Low E string (the thickest), open');
  // E2 sounds, written E3: three ledger lines below the staff; no screen keyboard for guitar.
  await expect(page.getByTestId('staff-note')).toHaveAttribute('data-position', '-7');
  await expect(page.locator('[data-midi]')).toHaveCount(0);
  await expect(page.getByTestId('play-mic')).toBeVisible();
});
