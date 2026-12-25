import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { writeWav } from '../fixtures/wav';

/** A 110 Hz string-like tone (A2, the open A string) that Chrome plays as the microphone. */
const SAMPLE_RATE = 48000;
const a2 = Float32Array.from({ length: 4 * SAMPLE_RATE }, (_, i) =>
  [0.4, 1, 0.6, 0.4, 0.25].reduce((v, a, k) => v + 0.2 * a * Math.sin((2 * Math.PI * (k + 1) * 110 * i) / SAMPLE_RATE), 0),
);
const wav = join(tmpdir(), 'tonwerk-a2.wav');
writeFileSync(wav, writeWav(a2, SAMPLE_RATE));

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

// The tuner shows its tour on the first visit; these tests skip it (its own test is below).
test.beforeEach(async ({ page }, info) => {
  if (info.title.startsWith('tour:')) {
    return;
  }
  await page.goto('/tuner');
  await page.getByTestId('tour').getByRole('button', { name: 'Skip' }).click();
});

/** The tuner's options live behind the gear; Escape closes them again. */
async function options(page: Page, change: () => Promise<void>) {
  await page.getByTestId('tuner-options-open').click();
  await expect(page.getByTestId('tuner-options')).toBeVisible();
  await change();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tuner-options')).toBeHidden();
}

test('the tuner tile opens the tuner, which hears the open A string', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-tuner.open').click();
  await expect(page).toHaveURL(/\/tuner$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tuner');

  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-toggle')).toHaveText('Stop');
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
  await expect(page.getByTestId('tuner-guidance')).toHaveText(/^✓\s*In tune!$/);
  await expect(page.getByTestId('tuner-scale')).toContainText('too low');
  await expect(page.getByTestId('tuner-scale-target')).toHaveText('A2'); // the string to tune to, in the middle
  await expect(page.getByTestId('tuner-scale')).not.toContainText('+50'); // cents only in pro mode
  await expect(page.getByTestId('tuner-frequency')).toHaveText(/^1(09\.9|10\.0|10\.1) Hz$/);
  await expect(page.getByTestId('tuner-trace').locator('polyline').first()).toBeAttached();
  await expect(page.getByTestId('tuner-strings').getByRole('button', { name: 'Play A2' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('tuner-display')).toHaveClass(/ring-success/);
  await expect(page.getByTestId('tuner-strings').getByRole('button').nth(1)).toHaveAttribute('data-tuned', 'true');
  // Green with a tick right away, while it is still the string being played.
  await expect(page.getByTestId('tuner-strings').getByRole('button').nth(1)).toHaveClass(/btn-success/);
  await expect(page.getByTestId('tuner-strings').getByRole('button').nth(1)).toContainText('✓');
  await expect(page.getByTestId('tuner-all-tuned')).toHaveCount(0); // only one of six strings

  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-toggle')).toHaveText('Start listening');
  await expect(page.getByTestId('tuner-toggle')).toBeFocused(); // the focus moves on to the button that is there now
  await expect(page.getByTestId('tuner-note')).toHaveCount(0);
});

test('simple mode: only the view options behind the gear; pro mode adds the rest', async ({ page }) => {
  await page.goto('/tuner');
  await expect(page.getByRole('switch', { name: 'Show scale' })).toBeHidden(); // not on the page itself
  await options(page, async () => {
    await expect(page.getByRole('switch', { name: 'Show scale' })).toBeVisible();
    await expect(page.getByTestId('tuner-options-pro')).toHaveCount(0);
  });
  await expect(page.getByTestId('tuner-tuning').locator('option')).not.toContainText(['Own tuning']);

  await page.getByTestId('mode-pro').click();
  await options(page, async () => {
    await expect(page.getByTestId('tuner-options-pro')).toBeVisible();
    await expect(page.getByTestId('tuner-input')).toBeVisible();
  });
  await expect(page.getByTestId('tuner-tuning').locator('option').last()).toHaveText('Own tuning');
});

test('the tuner remembers the tuning, and pro mode shows concert pitch and cents', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tuner-tuning').selectOption('guitar-drop-d');
  await expect(page.getByTestId('tuner-strings').getByRole('button').first()).toHaveText('D2');
  await options(page, async () => {
    await expect(page.getByTestId('tuner-a4')).toHaveText('A4 = 440 Hz');
    await page.getByRole('button', { name: 'Raise concert pitch' }).click();
    await expect(page.getByTestId('tuner-a4')).toHaveText('A4 = 441 Hz');
    const toggle = page.getByRole('switch', { name: 'Show scale' });
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
  });
  await expect(page.getByTestId('tuner-scale-labels')).toHaveCount(0);
  await expect(page.getByTestId('tuner-scale')).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('tuner-tuning')).toHaveValue('guitar-drop-d');
  await expect(page.getByTestId('tuner-scale-labels')).toHaveCount(0);
  await page.getByTestId('tuner-toggle').click();
  // 110 Hz measured against A4 = 441 Hz: about 3.9 cents flat.
  await expect(page.getByTestId('tuner-details')).toContainText('-3.9 Cent', { timeout: 10_000 });
  await expect(page.getByTestId('tuner-frequency')).toContainText('Hz');
});

test('14 instruments: choosing one shows its strings and its tunings', async ({ page }) => {
  await page.goto('/tuner');
  const instrument = page.getByTestId('tuner-instrument');
  await expect(instrument.locator('option')).toHaveCount(14);
  await expect(page.getByTestId('tuner-tuning')).toBeVisible(); // guitar: standard, drop D …

  await instrument.selectOption('violin');
  await expect(page.getByTestId('tuner-strings').getByRole('button')).toHaveText(['G3', 'D4', 'A4', 'E5']);
  await expect(page.getByTestId('tuner-tuning')).toHaveCount(0); // simple mode: only the standard tuning

  await instrument.selectOption('banjo-5');
  await expect(page.getByTestId('tuner-strings').getByRole('button')).toHaveText(['G4', 'D3', 'G3', 'B3', 'D4']);

  await options(page, () => page.getByRole('switch', { name: 'Show running line' }).uncheck());
  await page.reload();
  await expect(instrument).toHaveValue('banjo-5');
  await expect(page.getByTestId('tuner-trace')).toHaveCount(0);
});

test('the headstock view replaces the gauge; a tap on a peg plays the string', async ({ page }) => {
  await page.goto('/tuner');
  await options(page, () => page.getByTestId('tuner-display-headstock').click());
  const headstock = page.getByTestId('tuner-headstock');
  await expect(headstock.getByRole('button')).toHaveCount(6);
  await expect(page.getByTestId('tuner-scale')).toHaveCount(0); // the head is the display now
  await expect(page.getByTestId('tuner-strings')).toHaveCount(0);

  await page.getByTestId('mode-pro').click();
  await options(page, () => page.getByTestId('tuner-mode-manual').click());
  await headstock.getByRole('button', { name: 'Play G3' }).click();
  await expect(headstock.getByRole('button', { name: 'Play G3' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-headstock-meter').locator('circle')).toBeVisible();
  await page.getByTestId('tuner-instrument').selectOption('violin');
  await expect(headstock.getByRole('button')).toHaveCount(4);
  await page.reload();
  await expect(page.getByTestId('tuner-headstock')).toBeVisible();
});

test('pro mode: choose the input device and channel; a switch while listening keeps the tuner going', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
  await options(page, async () => {
    // After access is allowed the browser names its devices (here Chrome's fake device).
    await expect(page.getByTestId('tuner-device').locator('option')).not.toHaveCount(1);
    await page.getByTestId('tuner-channel').selectOption('0'); // channel 1 of the device
  });
  await expect(page.getByTestId('tuner-toggle')).toHaveText('Stop');
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
  await page.reload();
  await options(page, () => expect(page.getByTestId('tuner-channel')).toHaveValue('0'));
});

test('own tuning (pro): choose the note of each string; it is kept per instrument', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tuner-tuning').selectOption('custom:guitar-6');
  const editor = page.getByTestId('tuner-custom');
  await expect(editor.getByRole('combobox')).toHaveCount(6);
  await editor.getByRole('combobox', { name: 'String 1' }).selectOption({ label: 'C2' });
  await expect(page.getByTestId('tuner-strings').getByRole('button').first()).toHaveText('C2');

  await page.reload();
  await expect(page.getByTestId('tuner-tuning')).toHaveValue('custom:guitar-6');
  await expect(page.getByTestId('tuner-strings').getByRole('button').first()).toHaveText('C2');
});

test('pro mode: the strobe view drifts while the string is slightly off', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('mode-pro').click();
  await options(page, async () => {
    await page.getByTestId('tuner-meter-strobe').click();
    await page.getByRole('button', { name: 'Raise concert pitch' }).click(); // A4 = 441 Hz: 110 Hz is ~4 cents flat
  });
  await expect(page.getByTestId('tuner-strobe')).toBeVisible();
  await expect(page.getByTestId('tuner-scale')).toHaveCount(0);
  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
  const band = page.getByTestId('tuner-strobe').locator('pattern').first();
  const before = await band.getAttribute('patternTransform');
  await expect.poll(() => band.getAttribute('patternTransform')).not.toBe(before);
});

test('nothing jumps: when a note comes, everything keeps its place – only the button moves on, to stop', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('mode-pro').click();
  const toggle = page.getByTestId('tuner-toggle');
  const strings = page.getByTestId('tuner-strings');
  // Position on the page, not in the window: the click may scroll.
  const top = (locator: typeof toggle) => locator.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  const guidance = page.getByTestId('tuner-guidance');
  const before = { guidance: await top(guidance), strings: await top(strings) };
  await toggle.click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
  await expect(page.getByTestId('tuner-details')).toBeVisible();
  expect(await top(guidance)).toBeCloseTo(before.guidance, 0);
  expect(await top(strings)).toBeCloseTo(before.strings, 0);
});

test('the bass headstock has all keys in one row; the guitar has three a side', async ({ page }) => {
  await page.goto('/tuner');
  await options(page, () => page.getByTestId('tuner-display-headstock').click());
  const headstock = page.getByTestId('tuner-headstock');
  const xs = async () =>
    new Set(await headstock.getByRole('button').evaluateAll((b) => b.map((e) => Math.round(e.getBoundingClientRect().x))));
  expect((await xs()).size).toBe(2); // left and right column
  await page.getByTestId('tuner-instrument').selectOption('bass-4');
  await expect(headstock.getByRole('button')).toHaveCount(4);
  expect((await xs()).size).toBe(1); // one column
});

test('a tapped reference tone does not move the meter: measuring pauses while it sounds', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });

  await page.getByTestId('tuner-strings').getByRole('button', { name: 'Play E4' }).click();
  await expect(page.getByTestId('tuner-guidance')).toHaveText(/Reference tone – measuring paused/);
  await expect(page.getByTestId('tuner-note')).toHaveText('–');
  // After the tone (3 s) and the room's tail the tuner listens again.
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
});

test('tour: the first visit explains the tuner step by step, once; "?" starts it again', async ({ page }) => {
  await page.goto('/tuner');
  const tour = page.getByTestId('tour');
  await expect(tour).toContainText('Step 1 of 5');
  await expect(tour).toContainText('Your instrument');
  for (let i = 0; i < 4; i++) {
    await page.getByTestId('tour-next').click();
  }
  await expect(tour).toContainText('Step 5 of 5');
  await page.getByTestId('tour-next').click(); // "Done"
  await expect(tour).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('tuner-toggle')).toBeVisible();
  await expect(page.getByTestId('tour')).toHaveCount(0); // seen: not again by itself

  await page.keyboard.press('Shift+?');
  const help = page.getByTestId('help');
  await expect(help).toBeVisible();
  await expect(help.getByTestId('help-shortcuts')).toContainText('Ctrl+K');
  await help.getByTestId('help-tour').click();
  await expect(page.getByTestId('tour')).toContainText('Step 1 of 5');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tour')).toHaveCount(0);
});

test('tour: it ends with its page and does not dim the next one', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-tuner.open').click();
  await expect(page.getByTestId('tour')).toContainText('Step 1 of 5');
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('tour')).toHaveCount(0);
});

for (const viewport of [
  { width: 1024, height: 768 },
  { width: 375, height: 812 },
]) {
  test(`tour: the main button is in sight without scrolling at ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    // on phones the navigation bar covers the last 64 px
    const fold = viewport.height - (viewport.width < 640 ? 64 : 0);
    const main = { '/onboarding': 'onboarding-next', '/tuner': 'tuner-toggle', '/metronome-ui': 'metronome-toggle' };
    for (const [path, id] of Object.entries(main)) {
      await page.goto(path);
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.y + box.height, path).toBeLessThanOrEqual(fold);
    }
  });
}
