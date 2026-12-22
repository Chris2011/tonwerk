import { expect, test, type Page } from '@playwright/test';
import { fakeMidiKeyboard } from '../fixtures/midiKeyboard';

/** A tap on a key: down and up, so the same key can be played again (E, E …). */
async function press(page: Page, midi: number): Promise<void> {
  const key = page.locator(`[data-midi="${midi}"]`).first();
  await key.dispatchEvent('pointerdown');
  await key.dispatchEvent('pointerup');
}
const next = (page: Page) => page.getByTestId('exercise-next').click();

// Acceptance 7.5b, first half: unit 1 on the screen keyboard (the second half, with a MIDI keyboard, is below).
test('acceptance 7.5b: piano unit 1, the notes C to G on the screen keyboard, then Ode to Joy in wait mode', async ({ page }) => {
  await page.goto('/learn-path');
  const path = page.getByTestId('learn-path-learn-piano.treble');
  await expect(path).toContainText('Reading notes (treble clef)');
  // The keys sound like a piano: its recordings are loaded as the exercise opens.
  // (Built files have hashed names, so any MP3: on this page only the piano loads recordings.)
  const pianoSample = page.waitForResponse((r) => /\.mp3(\?|$)/.test(r.url()) && r.ok());
  await path.getByTestId('learn-unit-c-to-g').click();
  await pianoSample;

  // First the new notes are shown: by name, on the staff and on the keys.
  await expect(page.getByTestId('meet-name')).toHaveText('C');
  await page.getByTestId('meet-E4').click();
  await expect(page.getByTestId('meet-name')).toHaveText('E');
  await expect(page.getByTestId('staff-note')).toHaveAttribute('data-position', '0');
  await press(page, 62);
  await expect(page.getByTestId('meet-name')).toHaveText('D');
  await next(page);

  // A tap on the note plays it; the hint says so.
  await expect(page.getByTestId('note-staff-hint')).toHaveText('🔊 Tap the note head to hear it');
  await page.getByTestId('note-staff-play').click();
  // Recognise on the keys: a wrong key turns red, the right one green; help says which way, then names the note.
  await press(page, 62);
  await expect(page.getByTestId('exercise-feedback')).toHaveText('That was D. The right note is lower.');
  await press(page, 64);
  await expect(page.getByTestId('exercise-feedback')).toHaveText('This note is called C. Now you.');
  await expect(page.locator('[data-midi="62"]').first()).toHaveClass(/bg-error/);
  await press(page, 60);
  await expect(page.locator('[data-midi="60"]').first()).toHaveClass(/bg-success/);
  await next(page);
  // C4 done above; now E4, D by name; F and G are shown, then asked.
  await press(page, 64);
  await next(page);
  await page.getByTestId('letter-D').click();
  await next(page);
  await expect(page.getByTestId('meet-notes')).toBeVisible();
  await next(page);
  await press(page, 67);
  await next(page);
  await page.getByTestId('letter-F').click();
  await next(page);
  // Play E4 and G4 – each can be heard first.
  await page.getByTestId('play-reference').click();
  for (const midi of [64, 67]) {
    await press(page, midi);
    await next(page);
  }
  // Listen: C4 then G4.
  await page.getByTestId('choice-learn-piano.second').click();
  await next(page);

  // The song waits for the right note: a wrong one does not move it on.
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 11 of 11');
  await press(page, 60);
  await expect(page.getByTestId('exercise-feedback')).toHaveText('Not quite – try again.');
  await expect(page.getByTestId('song-notes').locator('[data-now="true"]')).toHaveText('E');
  for (const midi of [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62]) {
    await press(page, midi);
  }
  await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!');
  await next(page);
  await expect(page.getByTestId('learn-result-xp')).toHaveText('⭐ +110 points');

  // The song once more, in play-along: the melody to play, a backing of chords, waiting for each note at first.
  await page.getByTestId('learn-play-along').click();
  await expect(page).toHaveURL(/\/play-along\/learn-piano\.treble\.c-to-g\.song$/);
  await expect(page.getByTestId('play-along-track').locator('option:checked')).toHaveText('Melody');
  await expect(page.getByTestId('play-along-roles')).toContainText('Backing');
  await expect(page.getByTestId('falling-notes').getByTestId('falling-note')).toHaveCount(15);
  await expect(page.getByRole('switch', { name: 'Wait for each note' })).toBeChecked();
  await expect(page.getByTestId('play-along-backing')).toHaveAttribute('data-backing', 'ready', { timeout: 20_000 });
  await page.getByTestId('play-along-back').click();
  await expect(page).toHaveURL(/\/learn-path\/learn-piano\.treble\/c-to-g$/);
});

test('guitar unit 1: the open strings are written an octave up, with the string to play', async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('learn-path-learn-guitar.first').getByTestId('learn-unit-open-strings').click();
  await page.getByTestId('meet-A2').click();
  await expect(page.getByTestId('meet-caption')).toHaveText('A string, open');
  await next(page);
  await expect(page.getByTestId('play-hint')).toHaveText('Low E string (the thickest), open');
  // E2 sounds, written E3: three ledger lines below the staff; no screen keyboard for guitar.
  await expect(page.getByTestId('staff-note')).toHaveAttribute('data-position', '-7');
  await expect(page.locator('[data-midi]')).toHaveCount(0);
  await expect(page.getByTestId('play-mic')).toBeVisible();
});

const ODE = [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62];

test.describe('with a MIDI keyboard', () => {
  test.beforeEach(({ page }) => page.addInitScript(fakeMidiKeyboard));

  test('acceptance 7.5b: piano unit 1 on a MIDI keyboard – connected once, then the song without a mistake', async ({ page }) => {
    const play = (note: number) =>
      page.evaluate((n) => (window as unknown as { midiKeyboard: { play(n: number): void } }).midiKeyboard.play(n), note);
    await page.goto('/learn-path');
    await page.getByTestId('learn-path-learn-piano.treble').getByTestId('learn-unit-c-to-g').click();
    // Recognising: on the keys and by name.
    await next(page);
    for (const midi of [60, 64]) {
      await press(page, midi);
      await next(page);
    }
    await page.getByTestId('letter-D').click();
    await next(page);
    await next(page);
    await press(page, 67);
    await next(page);
    await page.getByTestId('letter-F').click();
    await next(page);

    // The first played note: connect the MIDI keyboard once …
    await page.getByTestId('play-midi').click();
    await expect(page.getByTestId('play-midi')).toHaveText(/MIDI on/);
    await play(64);
    await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!');
    await next(page);
    // … from then on every exercise listens to it by itself.
    await expect(page.getByTestId('play-midi')).toHaveText(/MIDI on/);
    await play(67);
    await next(page);
    await page.getByTestId('choice-learn-piano.second').click();
    await next(page);

    // Ode to Joy on the MIDI keyboard, every note right at the first try.
    await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 11 of 11');
    for (const note of ODE) {
      await play(note);
      await expect(page.getByTestId('exercise-feedback')).not.toHaveText('Not quite – try again.');
    }
    await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!');
    await next(page);
    await expect(page.getByTestId('learn-result-xp')).toHaveText('⭐ +110 points');
  });
});

test('drum unit 1: beats to tap, each with its task', async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('learn-path-learn-drums.first').getByTestId('learn-unit-first-beat').click();
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 1 of 6');
  await expect(page.getByTestId('lesson')).toContainText('Count to four');
  await next(page);
  await expect(page.getByText('Tap along with every beat – that is what the hi-hat plays.')).toBeVisible();
  await expect(page.getByTestId('rhythm-pattern')).toHaveAttribute('aria-label', 'A bar with 4 notes to tap');
});

test('voice unit 1: a note to sing in any octave, by microphone – no screen keyboard', async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('learn-path-learn-voice.first').getByTestId('learn-unit-first-notes').click();
  await expect(page.getByTestId('meet-name')).toHaveText('C');
  await next(page);
  await expect(page.getByTestId('play-hint')).toHaveText('Listen, then sing it on “la” – in your own octave.');
  await expect(page.locator('[data-midi]')).toHaveCount(0);
  await expect(page.getByTestId('play-mic')).toBeVisible();
});

test('a unit can be left at any time, back to the path', async ({ page }) => {
  await page.goto('/learn-path/learn-piano.treble/c-to-g');
  await page.getByTestId('learn-leave').click();
  await expect(page).toHaveURL(/\/learn-path$/);
});
