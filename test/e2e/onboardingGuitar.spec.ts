import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { writeWav } from '../fixtures/wav';

/** An open E minor chord (E2 B2 E3 G3 B3 E4), string-like (a few harmonics), as the fake microphone. */
const SAMPLE_RATE = 48000;
const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const NOTES = [40, 47, 52, 55, 59, 64].map(frequency);
const chord = Float32Array.from({ length: 4 * SAMPLE_RATE }, (_, i) =>
  NOTES.reduce(
    (sum, f) => sum + [1, 0.5, 0.33, 0.25].reduce((v, a, k) => v + 0.04 * a * Math.sin((2 * Math.PI * (k + 1) * f * i) / SAMPLE_RATE), 0),
    0,
  ),
);
const wav = join(tmpdir(), 'tonwerk-e-minor.wav');
writeFileSync(wav, writeWav(chord, SAMPLE_RATE));

// The very first start: no stored state, so the assistant opens by itself.
test.use({ storageState: { cookies: [], origins: [] } });

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

// Acceptance 7.2 (MASTERPLAN): a new user gets from the very first start to "E minor recognised" without help –
// only what the screens offer, no address typed in.
test('acceptance 7.2: from the first start to a recognised E minor, guided by the assistant alone', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await expect(page).toHaveURL(/\/onboarding$/); // it opens by itself
  const wizard = page.getByTestId('onboarding');
  await page.getByTestId('onboarding-next').click(); // welcome
  await page.getByTestId('onboarding-next').click(); // experience
  await page.getByTestId('onboarding-instrument-acoustic').click();
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Question 3 of 3');
  await page.getByTestId('onboarding-next').click();
  await page.getByTestId('onboarding-next').click(); // connect

  // Tuning: the tuner's own panel, embedded through its service.
  await expect(wizard.getByTestId('onboarding-progress')).toHaveText('Setup 2 of 3');
  const panel = page.getByTestId('tuner-panel');
  await expect(panel.getByTestId('tuner-strings').getByRole('button')).toHaveCount(6);
  await panel.getByTestId('tuner-toggle').click();
  await expect(panel.getByTestId('tuner-toggle')).toHaveText('Stop');
  await expect(panel.getByTestId('tuner-note')).not.toHaveText('–', { timeout: 10_000 });
  await page.getByTestId('onboarding-next').click();

  // The first chord: a chord box, the microphone, the analysis – and confetti.
  await expect(page.getByTestId('chord-diagram')).toBeVisible();
  // Which finger where: middle finger (2) and ring finger (3), and what the numbers mean.
  await expect(page.getByTestId('chord-diagram').locator('[data-finger]')).toHaveCount(2);
  await expect(page.getByTestId('chord-diagram')).toHaveAttribute('aria-label', /finger 2 \(middle finger\) on the A string, fret 2/);
  await expect(page.getByTestId('finger-legend')).toContainText('2 middle finger');
  await expect(page.getByTestId('finger-legend')).toContainText('o = play the string open');
  await page.getByTestId('onboarding-chord-reference').click(); // hear it first: it must not count as played
  await page.getByTestId('onboarding-chord-listen').click();
  await expect(page.getByTestId('onboarding-chord-listen')).toHaveText('Stop listening');
  await expect(page.getByTestId('onboarding-chord-status')).toContainText('That was E minor', { timeout: 15_000 });
  await expect(page.getByTestId('confetti')).toBeAttached();
  await page.getByTestId('onboarding-next').click();

  await expect(page.getByTestId('onboarding-summary')).toContainText('Acoustic guitar');
  // One big first action: the first lesson for this instrument.
  await page.getByTestId('onboarding-first-go').click();
  await expect(page).toHaveURL(/\/learn-path\/learn-guitar\.chords\/holding$/);
  await page.goto('/');
  await expect(page.getByTestId('tile-tuner.open')).toBeVisible();
});
