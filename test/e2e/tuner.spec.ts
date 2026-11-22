import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/** A 110 Hz plucked-string-like tone (A2, the open A string) as a 16-bit WAV that Chrome plays as the microphone. */
function writeWav(path: string, frequency: number, seconds = 4, sampleRate = 48000): void {
  const n = seconds * sampleRate;
  const data = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let v = 0;
    [0.4, 1, 0.6, 0.4, 0.25].forEach((a, k) => (v += a * Math.sin(2 * Math.PI * (k + 1) * frequency * t)));
    data.writeInt16LE(Math.round(v * 0.2 * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  writeFileSync(path, Buffer.concat([header, data]));
}

const wav = join(tmpdir(), 'tonwerk-a2.wav');
writeWav(wav, 110);

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});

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
  await expect(page.getByTestId('tuner-all-tuned')).toHaveCount(0); // only one of six strings

  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-note')).toHaveText('–');
});

test('the tuner remembers the tuning, and pro mode shows concert pitch and cents', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tuner-tuning').selectOption('guitar-drop-d');
  await expect(page.getByTestId('tuner-strings').getByRole('button').first()).toHaveText('D2');
  await expect(page.getByTestId('tuner-a4')).toHaveText('A4 = 440 Hz');
  await page.getByRole('button', { name: 'Raise concert pitch' }).click();
  await expect(page.getByTestId('tuner-a4')).toHaveText('A4 = 441 Hz');

  const toggle = page.getByRole('switch', { name: 'Show scale' });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(page.getByTestId('tuner-scale-labels')).toHaveCount(0);
  await expect(page.getByTestId('tuner-scale')).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('tuner-tuning')).toHaveValue('guitar-drop-d');
  await expect(page.getByRole('switch', { name: 'Show scale' })).not.toBeChecked();
  await expect(page.getByTestId('tuner-scale-labels')).toHaveCount(0);
  await expect(page.getByTestId('tuner-a4')).toHaveText('A4 = 441 Hz');
  await page.getByTestId('tuner-toggle').click();
  // 110 Hz measured against A4 = 441 Hz: about 3.9 cents flat.
  await expect(page.getByTestId('tuner-details')).toContainText('-3.9 Cent', { timeout: 10_000 });
  await expect(page.getByTestId('tuner-frequency')).toContainText('Hz');
});

test('14 instruments: choosing one shows its strings, a tuning choice only where there is one', async ({ page }) => {
  await page.goto('/tuner');
  const instrument = page.getByTestId('tuner-instrument');
  await expect(instrument.locator('option')).toHaveCount(14);
  await expect(page.getByTestId('tuner-tuning')).toBeVisible(); // guitar: standard, drop D …

  await instrument.selectOption('violin');
  await expect(page.getByTestId('tuner-strings').getByRole('button')).toHaveText(['G3', 'D4', 'A4', 'E5']);
  await expect(page.getByTestId('tuner-tuning')).toHaveCount(0);

  await instrument.selectOption('banjo-5');
  await expect(page.getByTestId('tuner-strings').getByRole('button')).toHaveText(['G4', 'D3', 'G3', 'B3', 'D4']);

  await page.getByRole('switch', { name: 'Show running line' }).uncheck();
  await page.reload();
  await expect(instrument).toHaveValue('banjo-5');
  await expect(page.getByRole('switch', { name: 'Show running line' })).not.toBeChecked();
});

test('the headstock view: one peg per string, a tap plays the string and chooses it', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('tuner-display-headstock').click();
  const headstock = page.getByTestId('tuner-headstock');
  await expect(headstock.getByRole('button')).toHaveCount(6);
  await page.getByTestId('tuner-mode-manual').click();
  await headstock.getByRole('button', { name: 'Play G3' }).click();
  await expect(headstock.getByRole('button', { name: 'Play G3' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('tuner-instrument').selectOption('violin');
  await expect(headstock.getByRole('button')).toHaveCount(4);
  await page.reload();
  await expect(page.getByTestId('tuner-headstock')).toBeVisible();
});
