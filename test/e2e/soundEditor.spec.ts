import { expect, test, type Page } from '@playwright/test';
import { SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';
import { stored } from './stored';

// Chrome's fake microphone beeps.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
});

/** Twenty seconds of a tone. */
const tone = Buffer.from(
  writeWav(
    Float32Array.from({ length: 20 * SAMPLE_RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE)),
    SAMPLE_RATE,
  ),
);
async function open(page: Page, name: string, buffer: Buffer) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('sound-open').click();
  await (await chooser).setFiles({ name, mimeType: 'audio/wav', buffer });
}
async function drag(page: Page, from: number, to: number) {
  const wave = page.getByTestId('sound-wave');
  // out from under the header, when the page is scrolled
  await wave.hover();
  const { x, y, width, height } = (await wave.boundingBox())!;
  await page.mouse.move(x + width * from, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * to, y + height / 2);
  await page.mouse.up();
}

test('a file is opened, cut, kept over a reload and saved', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('home-more').click();
  await page.getByTestId('tile-sound-editor.open').click();
  await open(page, 'My take.wav', tone);
  await expect(page.getByTestId('sound-name')).toHaveText('My take');
  const times = page.getByTestId('sound-times');
  await expect(times).toContainText('0:20.0 long');
  await expect(page.getByTestId('sound-delete')).toBeDisabled();

  await drag(page, 0.25, 0.5);
  await expect(times).toContainText('Marked: 0:05.0 to 0:10.0');
  await page.getByTestId('sound-copy').click();
  await page.getByTestId('sound-delete').click();
  await expect(times).toContainText('0:15.0 long');
  await page.getByTestId('sound-paste').click();
  await expect(times).toContainText('0:20.0 long');
  await page.keyboard.press('Control+z');
  await expect(times).toContainText('0:15.0 long');

  await page.getByTestId('sound-play').click();
  await expect(page.getByTestId('sound-head')).toBeVisible();
  await page.getByTestId('sound-play').click();
  await expect(page.getByTestId('sound-head')).toHaveCount(0);

  // on the disk before the page goes
  await expect.poll(async () => JSON.stringify(await stored(page, ['sound-editor', 'sound']))).toMatch(/"pieces":\[\{.*\},\{/);
  await page.reload();
  await expect(times).toContainText('0:15.0 long');
  const download = page.waitForEvent('download');
  await page.getByTestId('sound-save-mp3').click();
  expect((await download).suggestedFilename()).toBe('My take.mp3');

  await open(page, 'notes.wav', Buffer.from('no sound'));
  await expect(page.getByRole('alert')).toContainText('cannot be read');
  await expect(page.getByTestId('sound-name')).toHaveText('My take');
});

test('a part is faded, everything made slower, and the sound goes on into the studio', async ({ page }) => {
  await page.goto('/sound-editor');
  await open(page, 'Riff.wav', tone);
  const times = page.getByTestId('sound-times');
  await drag(page, 0.5, 0.75);
  await page.getByTestId('sound-fadeOut').click();
  await expect(page.getByTestId('sound-undo')).toBeEnabled();
  await expect(times).toContainText('0:20.0 long');
  await page.getByTestId('sound-delete').click();
  await expect(times).toContainText('0:15.0 long');
  await page.getByTestId('sound-more').click();
  await page.getByTestId('sound-slower').click();
  await expect(times).toContainText('0:16.7 long', { timeout: 30_000 });
  await page.getByTestId('sound-studio').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  await expect(page.getByTestId('studio-clip')).toHaveCount(1);
  await expect(page.getByTestId('studio-tracks')).toContainText('Riff');
});

test('the noise is taken out, in pro mode learned from a marked part', async ({ page }) => {
  await page.goto('/sound-editor');
  await open(page, 'Hiss.wav', tone);
  const undo = page.getByTestId('sound-undo');
  await page.getByTestId('sound-denoise').click();
  await expect(undo).toBeEnabled({ timeout: 45_000 });
  await undo.click();
  await expect(undo).toBeDisabled();

  await page.getByTestId('mode-pro').click();
  await drag(page, 0.25, 0.3);
  await page.getByTestId('sound-noise').click();
  await expect(page.getByTestId('sound-noise-known')).toContainText('learned');
  await page.getByTestId('sound-denoise').click();
  await expect(undo).toBeEnabled({ timeout: 45_000 });
  await expect(page.getByTestId('sound-times')).toContainText('0:20.0 long');
});

test('a recording from the microphone; exact times in pro mode', async ({ page }) => {
  await page.goto('/sound-editor');
  await page.getByTestId('sound-record').click();
  await expect(page.getByTestId('sound-recording')).toContainText('0:01.', { timeout: 15_000 });
  await page.getByTestId('sound-record-stop').click();
  await expect(page.getByTestId('sound-name')).toHaveText('Recording');

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('sound-smooth').getByRole('switch').uncheck();
  await page.getByTestId('sound-to').fill('0.75');
  await page.getByTestId('sound-to').press('Enter');
  await page.getByTestId('sound-from').fill('0:00.250');
  await page.getByTestId('sound-from').press('Enter');
  await page.getByTestId('sound-keep').click();
  await expect(page.getByTestId('sound-times')).toContainText('0:00.5 long');
  await page.getByTestId('sound-zoom-in').click();
  await expect(page.getByTestId('sound-scroll')).toBeVisible();
});
