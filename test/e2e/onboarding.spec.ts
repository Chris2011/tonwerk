import { expect, test } from '@playwright/test';

// The very first start: no stored state, so the assistant opens by itself.
test.use({ storageState: { cookies: [], origins: [] } });

// Chrome's fake microphone plays a steady beep: enough for the level test, never the latency clicks.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
});

test('a new user answers a few questions, tries the microphone and gets a Tonwerk that fits', async ({ page }) => {
  test.setTimeout(45_000);
  // First start: the assistant opens by itself, there is no tile for it.
  await page.goto('/');
  await expect(page).toHaveURL(/\/onboarding$/);
  const wizard = page.getByTestId('onboarding');
  // Three questions, whatever is answered.
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Question 1 of 3');

  await page.getByTestId('onboarding-goal-learn').click();
  await page.getByTestId('onboarding-next').click();
  await page.getByTestId('onboarding-experience-advanced').click();
  await page.getByTestId('onboarding-next').click();

  // The playing hand only matters for guitars; it is kept in place (hidden), so nothing jumps.
  await expect(page.getByTestId('onboarding-hand-left')).toBeHidden();
  await page.getByTestId('onboarding-instrument-piano').click();
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Question 3 of 3');

  // "Later": it does not push itself again; the header and the settings show how far it got and go on there.
  await page.getByTestId('onboarding-later').click();
  await expect(page).toHaveURL(/\/$/);
  await page.reload();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('tile-onboarding.start')).toHaveCount(0);
  await expect(page.getByTestId('onboarding-badge')).toContainText('Question 3 of 3');
  await page.goto('/settings');
  await expect(page.getByTestId('onboarding-setting')).toContainText('Question 3 of 3');
  await page.getByTestId('onboarding-setting-action').click();
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Question 3 of 3');
  await page.getByTestId('onboarding-later').click();
  await page.getByTestId('onboarding-badge').click();
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Question 3 of 3');
  await expect(page.getByTestId('onboarding-instrument-piano').getByRole('checkbox')).toBeChecked();
  await page.getByTestId('onboarding-next').click();

  // Connect: the microphone opens from a click, the bar moves, the sound is confirmed.
  await page.getByTestId('onboarding-connect-start').click();
  await expect(page.getByTestId('onboarding-connect-status')).toContainText('Sound is coming in', { timeout: 10_000 });
  await expect(page.getByTestId('onboarding-connect-start')).toHaveText('Switch off the microphone');
  // The fake beep comes and goes: the bar shows it within a second.
  const loudest = await page.getByTestId('onboarding-level').evaluate(async (bar) => {
    let max = 0;
    for (let i = 0; i < 40; i++) {
      max = Math.max(max, Number(bar.getAttribute('aria-valuenow')));
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    return max;
  });
  expect(loudest).toBeGreaterThan(30);
  await page.getByTestId('onboarding-next').click();

  // Latency: the beep is no click, so the step says so – and can be skipped.
  await page.getByTestId('onboarding-latency-measure').click();
  await expect(page.getByTestId('onboarding-latency-status')).toContainText('did not hear the clicks', { timeout: 15_000 });
  await page.getByTestId('onboarding-next').click();

  // First success on the piano: E, G and B held on the screen keyboard (no tuning step for a piano).
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Setup 3 of 3');
  // The keys to press carry the right hand's fingers: thumb, middle finger, little finger.
  await expect(page.locator('[data-midi="64"] [data-finger="1"]')).toBeVisible();
  await expect(page.locator('[data-midi="71"] [data-finger="5"]')).toBeVisible();
  await expect(page.getByTestId('finger-legend')).toContainText('1 thumb');
  for (const midi of [64, 67, 71]) {
    await page.locator(`[data-midi="${midi}"]`).dispatchEvent('pointerdown');
  }
  await expect(page.getByTestId('onboarding-chord-status')).toContainText('That was E minor');
  await expect(page.getByTestId('confetti')).toBeAttached();
  await page.getByTestId('onboarding-next').click();

  await expect(page.getByTestId('onboarding-summary')).toContainText('Pro mode');
  await expect(page.getByTestId('onboarding-summary')).toContainText('Piano / keyboard');
  // Learning, advanced: the first action is the lessons page; "To the home page" leaves it for later.
  await expect(page.getByTestId('onboarding-first')).toContainText('Lessons for you');
  await expect(page.getByTestId('onboarding-next')).toHaveText('To the home page');
  await page.getByTestId('onboarding-next').click();

  // Home page: the assistant is done, guitar things are off, pro mode is on – also after a reload.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('toast').filter({ hasText: 'Getting started is done' })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('tile-onboarding.start')).toHaveCount(0);
  await expect(page.getByTestId('onboarding-badge')).toHaveCount(0);
  await expect(page.getByTestId('tile-tuner.open')).toHaveCount(0);
  await expect(page.getByTestId('mode-pro')).toHaveAttribute('aria-checked', 'true');

  // Help runs it again.
  await page.keyboard.press('Shift+?');
  await page.getByTestId('help-command-onboarding.start').click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByTestId('onboarding-goal-learn').getByRole('checkbox')).toBeChecked();
});

test('just looking around: no setup, and the first action is a song to play', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('onboarding-goal-explore').click();
  for (let i = 0; i < 3; i++) {
    await page.getByTestId('onboarding-next').click();
  }
  await expect(page.getByTestId('onboarding-progress').first()).toHaveText('Done');
  await page.getByTestId('onboarding-first-go').click();
  await expect(page).toHaveURL(/\/library$/);
  await expect(page.getByTestId('library-starters')).toBeVisible();
});
