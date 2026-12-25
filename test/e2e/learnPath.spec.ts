import { expect, test } from '@playwright/test';
import { stored } from './stored';

// Content comes from the example plugin (dev builds): one unit with two `choice` exercises.
test('a unit is played exercise by exercise; points, streak and the finished unit are kept', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-learn-path.open').click();
  await expect(page).toHaveURL(/\/learn-path$/);
  await expect(page.getByTestId('learn-xp')).toHaveText('⭐ 0 points');
  await page.getByTestId('learn-path-example.notes').getByTestId('learn-unit-note-names').click();

  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 1 of 2');
  await page.getByTestId('choice-C').click();
  await expect(page.getByTestId('exercise-feedback')).toHaveText('Not quite – try again.');
  await expect(page.getByTestId('choice-C')).toHaveClass(/btn-error/); // the wrong answer turns red
  await expect(page.getByTestId('exercise-next')).toBeHidden();
  await page.getByTestId('choice-D').click();
  await expect(page.getByTestId('choice-D')).toHaveClass(/btn-success/); // the right one green
  await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!');
  await page.getByTestId('exercise-next').click();

  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 2 of 2');
  await page.getByTestId('choice-F').click();
  await page.getByTestId('exercise-next').click();

  await expect(page.getByTestId('learn-result-xp')).toHaveText('⭐ +20 points');
  await page.getByTestId('learn-back').click();
  await page.reload();
  await expect(page.getByTestId('learn-xp')).toHaveText('⭐ 20 points');
  await expect(page.getByTestId('learn-streak')).toHaveText('🔥 1 day in a row');
  await expect(page.getByTestId('learn-unit-note-names')).toHaveText('Again');
  // The card on top goes on with the same path – here and on the home page.
  await expect(page.getByTestId('learn-next')).toContainText('Continue');
  await page.goto('/');
  await expect(page.getByTestId('home-start')).toContainText('Continue');
  await page.getByTestId('start-go').click();
  await expect(page).toHaveURL(/\/learn-path\/example\.notes\/every-type$/);
});

test('every exercise type: name a note, play one, listen, tap a rhythm', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/learn-path');
  // The first unit opens the second.
  await page.getByTestId('learn-unit-note-names').click();
  for (const answer of ['D', 'F']) {
    await page.getByTestId(`choice-${answer}`).click();
    await page.getByTestId('exercise-next').click();
  }
  await page.getByTestId('learn-back').click();
  await page.getByTestId('learn-unit-every-type').click();

  // Recognise: E4 sits on the bottom line of the treble staff.
  await expect(page.getByTestId('staff-note')).toHaveAttribute('data-position', '0');
  await page.getByTestId('letter-F').click();
  await expect(page.getByTestId('exercise-feedback')).toHaveText('That was F. The right note is lower.');
  await page.getByTestId('letter-E').click();
  await page.getByTestId('exercise-next').click();

  // Play: G4 on the screen keyboard (a wrong key first).
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 2 of 4');
  await page.locator('[data-midi="65"]').dispatchEvent('pointerdown');
  await expect(page.getByTestId('exercise-feedback')).toHaveText('That was F. The right note is higher.');
  await page.locator('[data-midi="67"]').dispatchEvent('pointerdown');
  await expect(page.getByTestId('exercise-feedback')).toHaveText('✓ Right!');
  await page.getByTestId('exercise-next').click();

  // Listen: C4 then G4 – the second was higher.
  await page.getByTestId('listen-play').click();
  await page.getByTestId('choice-example.path.second').click();
  await page.getByTestId('exercise-next').click();

  // Rhythm: counted in, then nobody taps – every note is marked missed.
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 4 of 4');
  await page.getByTestId('rhythm-start').click();
  await expect(page.getByTestId('exercise-feedback')).toHaveText('Not quite – try again.', { timeout: 10_000 });
  await expect(page.getByTestId('rhythm-pattern').locator('[data-hit="false"]')).toHaveCount(4);
  await expect(page.getByTestId('rhythm-start')).toBeEnabled();
});

test('training: a generated unit of eight, a result with the level, and the next unit', async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('learn-more').click();
  const training = page.getByTestId('learn-training-learn-piano.curriculum');
  await expect(training).toContainText('Piano training');
  await expect(training.getByRole('listitem').filter({ hasText: 'Higher or lower' })).toContainText('Level 1 of 3');
  await training.getByTestId('train-hear-direction').click();

  await expect(page.getByTestId('training-level')).toContainText('Beginner');
  for (let i = 1; i <= 8; i++) {
    await expect(page.getByTestId('learn-progress')).toHaveText(`Exercise ${i} of 8`);
    // first guess "the first"; if that was wrong, the other one
    await page.getByTestId('choice-learn-path.generated.first').click();
    if (!(await page.getByTestId('exercise-next').isVisible())) {
      await page.getByTestId('choice-learn-path.generated.second').click();
    }
    await page.getByTestId('exercise-next').click();
  }
  await expect(page.getByTestId('training-result')).toContainText(/\d of 8 right at the first try/);
  await expect(page.getByTestId('training-move')).toHaveText(/Level up|Same level|One level back/);

  await page.getByTestId('training-next').click();
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 1 of 8');
  await page.goto('/learn-path');
  await expect(page.getByTestId('learn-xp')).toHaveText('⭐ 80 points');
});

test("a skill path: the first level's check, passed, opens the next level", async ({ page }) => {
  await page.goto('/learn-path');
  await page.getByTestId('learn-more').click();
  const path = page.getByTestId('learn-path-learn-piano.curriculum.right');
  await expect(path).toContainText('Piano: right hand');
  await expect(path.getByTestId('learn-unit-play-notes-2')).toBeDisabled();
  await path.getByTestId('learn-unit-play-notes-1').click();
  await page.getByTestId('step-check').click();

  // C4 to G4, read from the staff: its lines and spaces are counted from the bottom line (E4)
  const KEYS: Record<string, number> = {
    '-2': 60,
    '-1': 62,
    '0': 64,
    '1': 65,
    '2': 67,
  };
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByTestId('learn-progress')).toHaveText(`Exercise ${i} of 10`);
    const position = await page.getByTestId('staff-note').getAttribute('data-position');
    const key = page.locator(`[data-midi="${KEYS[position!]}"]`).first();
    await key.dispatchEvent('pointerdown');
    await key.dispatchEvent('pointerup');
    await page.getByTestId('exercise-next').click();
  }
  await expect(page.getByTestId('step-verdict')).toHaveText('Level passed!');
  await page.getByTestId('step-next').click();
  await expect(page).toHaveURL(/\/play-notes-2$/);
  await expect(page.getByTestId('step-check')).toBeVisible();

  // kept; the level after it is still locked
  await page.goto('/learn-path/skills/learn-piano.curriculum.right/scales-1');
  await expect(page.getByTestId('step-locked')).toBeVisible();
});

test('the daily workout starts from my progress, for the instrument chosen', async ({ page }) => {
  await page.goto('/progress');
  await page.getByTestId('progress-workout-start').click();
  await expect(page).toHaveURL(/\/learn-path\/workout$/);
  await page.getByTestId('workout-instrument').selectOption({ label: 'Guitar training' });
  await page.getByTestId('workout-start').click();
  await expect(page.getByTestId('learn-part')).toHaveText('Warm-up');
  await expect(page.getByTestId('learn-progress')).toHaveText('Exercise 1 of 8');
  await expect(page.getByTestId('play-mic')).toBeVisible();

  // the choice is kept
  await expect.poll(() => stored(page, ['learn-path', 'workoutCurriculum'])).toBeTruthy();
  await page.reload();
  await expect(page.getByTestId('workout-instrument').locator('option:checked')).toHaveText('Guitar training');
});

test('the weekly challenge: a score to beat, the song of the week in play-along, its result kept', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/progress');
  await page.getByTestId('progress-challenge-open').click();
  await expect(page.getByTestId('challenge-goal')).toHaveText('1,500');
  await expect(page.getByTestId('challenge-best')).toHaveText('–');
  await page.getByTestId('challenge-play').click();
  await page.getByTestId('play-along-input').selectOption('play-keys.screen');
  await expect(page.getByRole('switch', { name: 'Wait for each note' })).not.toBeChecked();
  await page.getByTestId('play-along-start').click();
  // every note of the range now and then: some are hit
  const result = page.getByTestId('play-along-result');
  const keys = page.locator('[data-midi]');
  for (let i = 0; !(await result.isVisible()); i++) {
    const key = keys.nth(i % Math.max(1, await keys.count()));
    await key.dispatchEvent('pointerdown', undefined, { timeout: 1000 }).catch(() => {});
    await key.dispatchEvent('pointerup', undefined, { timeout: 1000 }).catch(() => {});
  }
  const points = await result.getByTestId('result-points').textContent();
  await page.getByTestId('play-along-back').click();
  const shown = Number(points) ? Number(points).toLocaleString('en') : '–';
  await expect(page.getByTestId('challenge-best')).toHaveText(shown);
});
