import { riffWav } from '../fixtures/riff';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { boxOf } from './mouse';

// Chrome's fake microphone plays a beep every second.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
});

test('studio: record a song, hear it, undo, find it again', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-studio.open').click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.getByTestId('studio-new').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  // An empty song: the red button and "Add …", the rest comes with the first track – or in pro mode.
  for (const id of ['play', 'loop', 'mixer', 'mastering', 'export', 'snapshots', 'count-in', 'add-file']) {
    await expect(page.getByTestId(`studio-${id}`)).toHaveCount(0);
  }
  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('studio-play')).toBeDisabled();
  await expect(page.getByTestId('studio-add-file')).toBeVisible();
  await page.getByTestId('mode-simple').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();

  const tracks = page.getByTestId('studio-track');
  for (const n of [1, 2]) {
    await page.getByTestId('studio-record').click();
    await expect(page.getByTestId('studio-state')).toHaveText('Recording');
    await page.waitForTimeout(1500);
    await page.getByTestId('studio-stop').click();
    await expect(tracks).toHaveCount(n);
  }
  await expect(tracks.first()).toContainText('Recording 1');
  await page.getByTestId('studio-undo').click();
  await expect(tracks).toHaveCount(1);

  // the clip on its track: copy, move by key, delete, undo
  const clips = page.getByTestId('studio-clip');
  await clips.first().click();
  await page.getByTestId('studio-clip-copy').click();
  await expect(clips).toHaveCount(2);
  const left = () => clips.nth(1).evaluate((el) => (el as HTMLElement).style.left);
  const before = await left();
  await clips.nth(1).press('ArrowRight');
  await expect.poll(left).not.toBe(before);
  // shorter by a key, softer by a key; undo brings it back
  const width = () => clips.nth(1).evaluate((el) => (el as HTMLElement).getBoundingClientRect().width);
  const wide = await width();
  await clips.nth(1).press('Shift+ArrowLeft');
  await expect.poll(width).toBeLessThan(wide);
  await clips.nth(1).press('i');
  await expect(page.getByTestId('studio-clip-fadeIn')).not.toHaveAttribute('style', /left: 0%/);
  await page.getByTestId('studio-clip-delete').click();
  await expect(clips).toHaveCount(1);

  // plays to its end and is back at the start
  await page.getByTestId('studio-play').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Playing');
  await expect(page.getByTestId('studio-state')).toHaveText('Ready');
  await expect(page.getByTestId('studio-time')).toHaveText('0:00.0');

  // out as a file
  // the mixer plays it too, and is quiet when it is left
  await page.getByTestId('studio-mixer').click();
  await page.getByTestId('mixer-play').click();
  await expect(page.getByTestId('mixer-play')).toContainText('Stop');
  await expect(page.getByTestId('mixer-time')).not.toHaveText('0:00.0');
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-state')).toHaveText('Ready');

  await page.getByTestId('studio-export').click();
  await page.getByTestId('export-bits-16').click();
  await page.getByTestId('export-target--14').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('export-start').click();
  expect((await download).suggestedFilename()).toBe('New song.wav');
  await expect(page.getByTestId('export-done')).toContainText('1 file');
  await expect(page.getByTestId('export-loudness')).toContainText('LUFS');
  // the first bar as FLAC, which the browser can read: two seconds at 120 bpm
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('export-part').selectOption('bars');
  await page.getByTestId('export-to').fill('0');
  await expect(page.getByTestId('export-start')).toBeDisabled();
  await page.getByTestId('export-to').fill('1');
  await page.getByTestId('export-format-flac').click();
  const flac = page.waitForEvent('download');
  await page.getByTestId('export-start').click();
  expect((await flac).suggestedFilename()).toBe('New song - 1.flac');
  const bytes = [...(await readFile((await (await flac).path())!))];
  const seconds = await page.evaluate(
    async (all) => (await new OfflineAudioContext(2, 1, 48_000).decodeAudioData(Uint8Array.from(all).buffer)).duration,
    bytes,
  );
  expect(seconds).toBeCloseTo(2, 2);
  // small, in simple mode too
  await page.getByTestId('mode-simple').click();
  await page.getByTestId('export-format-mp3').click();
  await page.getByTestId('export-quality-small').click();
  const mp3 = page.waitForEvent('download');
  await page.getByTestId('export-start').click();
  expect((await mp3).suggestedFilename()).toBe('New song.mp3');
  await page.getByRole('link', { name: 'Back to the song' }).click();

  await page.getByTestId('studio-title').fill('My first song');
  await page.keyboard.press('Enter');
  await page.getByRole('link', { name: 'Your songs' }).click();
  await expect(page.getByTestId('studio-open')).toContainText('My first song');
  await page.reload();
  await page.getByTestId('studio-open').click();
  await expect(tracks).toHaveCount(1);

  await page.getByRole('link', { name: 'Your songs' }).click();
  await page.getByTestId('studio-delete').click();
  await page.getByTestId('studio-delete-confirm').click();
  await expect(page.getByTestId('studio-open')).toHaveCount(0);
});

/** A WAV file of our own: a second of a 440 Hz tone, stereo, 44.1 kHz. */
function toneWav(): Buffer {
  const rate = 44_100;
  const frames = rate;
  const data = Buffer.alloc(44 + frames * 4);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + frames * 4, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    const v = Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000);
    data.writeInt16LE(v, 44 + i * 4);
    data.writeInt16LE(v, 46 + i * 4);
  }
  return data;
}

test('studio: an audio file becomes a track, one that cannot be read is told', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-file').click();
  await (
    await chooser
  ).setFiles([
    { name: 'Tone.wav', mimeType: 'audio/wav', buffer: toneWav() },
    { name: 'Broken.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('not audio') },
  ]);
  await expect(page.getByTestId('studio-track')).toHaveCount(1);
  await expect(page.getByTestId('studio-track')).toContainText('Tone');
  await expect(page.getByTestId('toast').filter({ hasText: '“Broken.mp3” cannot be read here' })).toBeVisible();
  await expect(page.getByTestId('studio-play')).toBeEnabled();
});

test('studio: an instrument track, played on the screen keys and recorded', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await expect(page.getByTestId('studio-instrument')).toBeVisible();
  await expect(page.getByTestId('studio-instrument-choice')).toHaveValue('instruments-basic.synth');
  await expect(page.getByTestId('studio-record')).toContainText('Record notes');

  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  const keys = page.getByTestId('studio-keys');
  for (const midi of [60, 64, 67]) {
    await keys.locator(`[data-midi="${midi}"]`).dispatchEvent('pointerdown');
    await page.waitForTimeout(200);
    await keys.locator(`[data-midi="${midi}"]`).dispatchEvent('pointerup');
  }
  await page.getByTestId('studio-stop').click();
  await expect(page.getByTestId('studio-notes')).toHaveCount(1);
  await expect(page.getByTestId('studio-notes').locator('rect')).toHaveCount(3);

  // a real piano plays it, from the file too
  await page.getByTestId('studio-instrument-choice').selectOption('sounds.piano');
  await page.getByTestId('studio-export').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('export-start').click();
  await download;
  await expect(page.getByTestId('export-loudness')).toContainText('LUFS');
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await page.getByTestId('studio-undo').click();

  // another instrument for the track, then undo
  await page.getByTestId('studio-instrument-choice').selectOption('instruments-basic.drums');
  await expect(page.getByTestId('studio-instrument-choice')).toHaveValue('instruments-basic.drums');
  await page.getByTestId('studio-undo').click();
  await expect(page.getByTestId('studio-instrument-choice')).toHaveValue('instruments-basic.synth');

  // the piano roll: draw a note, quantise, transpose, back
  await page.getByTestId('studio-notes').click();
  await page.getByTestId('studio-clip-notes').click();
  await expect(page.getByTestId('piano-roll-note')).toHaveCount(3);
  await page.getByTestId('piano-roll-add').click();
  await expect(page.getByTestId('piano-roll-note')).toHaveCount(4);
  await page.getByTestId('piano-roll-up').click();
  await expect(page.getByTestId('piano-roll-note').last()).toHaveAccessibleName(/^C♯4/);
  await page.getByTestId('piano-roll-how').selectOption('staccato');
  await expect(page.getByTestId('piano-roll-note').last()).toHaveAccessibleName(/staccato/);
  await page.getByTestId('piano-roll-note').last().press('Delete');
  await expect(page.getByTestId('piano-roll-note')).toHaveCount(3);
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-notes').locator('rect')).toHaveCount(3);
});

test('studio: a mixer with a bus, a send and a reverb on it', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mixer').click();
  await page.getByTestId('mixer-add-bus').click();
  await page.getByTestId('mixer-send-add').selectOption({ label: 'Bus 1' });
  await expect(page.getByTestId('mixer-send')).toHaveCount(1);
  const bus = page.getByTestId('mixer-strip').nth(1);
  await bus.getByTestId('mixer-insert-add').selectOption({ label: 'Reverb' });
  await bus.getByTestId('mixer-insert-preset').selectOption({ label: 'Cathedral' });
  await expect(bus.getByTestId('mixer-insert-preset')).toHaveValue('cathedral');
  await bus.getByTestId('mixer-insert-on').click();
  await expect(bus.getByTestId('mixer-insert-on')).toHaveText('Off');
  // pro mode: every knob
  await page.getByTestId('mode-pro').click();
  await bus.getByTestId('mixer-insert-knobs').click();
  await expect(page.getByTestId('mixer-knobs')).toContainText('Size');
});

test('studio: record into an armed track, hearing oneself through its effects', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  for (let take = 0; take < 2; take++) {
    await page.getByTestId('studio-record').click();
    await expect(page.getByTestId('studio-state')).toHaveText('Recording');
    await page.waitForTimeout(1200);
    await page.getByTestId('studio-stop').click();
    if (take === 0) {
      await expect(page.getByTestId('studio-track')).toHaveCount(1);
      await page.getByTestId('studio-arm-mic').click();
      await page.getByTestId('studio-monitor').check();
      await expect(page.getByTestId('studio-mic')).toContainText('headphones');
    }
  }
  await expect(page.getByTestId('studio-track')).toHaveCount(1);
  await expect(page.getByTestId('studio-clip')).toHaveCount(2);
});

test('studio: takes over a loop, put together by a swipe', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('studio-stop').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(1);

  // a loop of about a bar, by Shift + drag on the ruler
  const ruler = await boxOf(page.getByTestId('studio-ruler'));
  await page.keyboard.down('Shift');
  await page.mouse.move(ruler.x + 1, ruler.y + ruler.height / 2);
  await page.mouse.down();
  await page.mouse.move(ruler.x + 80, ruler.y + ruler.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(page.getByTestId('studio-loop-range')).toBeVisible();

  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(5000);
  await page.getByTestId('studio-stop').click();
  await page.getByTestId('studio-takes').first().click();
  await expect(page).toHaveURL(/\/takes\//);
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await expect(page.getByTestId('take').nth(1)).toBeVisible();

  // a swipe over the first take: that part plays from it, behind where the last one was stopped
  const lane = await boxOf(page.getByTestId('take-lane').first());
  await page.mouse.move(lane.x + lane.width * 0.6, lane.y + lane.height / 2);
  await page.mouse.down();
  await page.mouse.move(lane.x + lane.width * 0.8, lane.y + lane.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId('take-in-parts').first()).toBeVisible();
  await expect(page.getByTestId('take-part')).toHaveCount(2);
  await expect(page.getByTestId('take-active')).toHaveCount(0);
});

test('studio: in pro mode the bars of the loop are removed over every track', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(3000);
  await page.getByTestId('studio-stop').click();
  const clip = page.getByTestId('studio-clip');
  const width = async () => (await clip.first().boundingBox())!.width;
  const before = await width();

  const ruler = await boxOf(page.getByTestId('studio-ruler'));
  await page.keyboard.down('Shift');
  await page.mouse.move(ruler.x + 2, ruler.y + ruler.height / 2);
  await page.mouse.down();
  await page.mouse.move(ruler.x + 10, ruler.y + ruler.height / 2);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(page.getByTestId('studio-range-tools')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('studio-range-remove').click();
  await expect(page.getByTestId('studio-range-tools')).toHaveCount(0);
  await expect.poll(width).toBeLessThan(before * 0.6);
  await page.getByTestId('studio-undo').click();
  await expect.poll(width).toBeCloseTo(before, 0);
});

test('studio: song parts added, dragged with their music, copied and deleted', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(1500);
  await page.getByTestId('studio-stop').click();

  const parts = page.getByTestId('studio-part');
  await page.getByTestId('studio-part-add').click();
  await page.getByTestId('studio-part-kind').selectOption('chorus');
  await page.getByTestId('studio-part-add').click();
  await expect(parts.nth(0)).toHaveAttribute('aria-label', 'Verse, bars 1–4');
  await expect(parts.nth(1)).toHaveAttribute('aria-label', 'Chorus, bars 5–8');

  // the chorus dragged to the start: the verse and its recording move behind it
  const clipLeft = () =>
    page
      .getByTestId('studio-clip')
      .first()
      .evaluate((el) => (el as HTMLElement).style.left);
  const before = await clipLeft();
  const chorus = await boxOf(parts.nth(1));
  const start = await boxOf(parts.nth(0));
  await page.mouse.move(chorus.x + 10, chorus.y + chorus.height / 2);
  await page.mouse.down();
  await page.mouse.move(start.x + 10, chorus.y + chorus.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(parts.nth(0)).toHaveAttribute('aria-label', 'Chorus, bars 1–4');
  await expect.poll(clipLeft).not.toBe(before);

  await page.getByTestId('studio-part-copy').click();
  await expect(parts).toHaveCount(3);
  await page.getByTestId('studio-part-remove').click();
  await expect(parts).toHaveCount(2);
  await page.getByTestId('studio-undo').click();
  await expect(parts).toHaveCount(3);
});

test('studio: a punch records only the bars of the loop into the armed track, and stops by itself', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(5000);
  await page.getByTestId('studio-stop').click();
  await expect(page.getByTestId('studio-clip')).toHaveCount(1);
  await page.getByTestId('studio-arm-mic').click();

  // a loop over the second bar (two seconds at 120 BPM, 40 pixels a second)
  const ruler = await boxOf(page.getByTestId('studio-ruler'));
  await page.keyboard.down('Shift');
  await page.mouse.move(ruler.x + 85, ruler.y + ruler.height / 2);
  await page.mouse.down();
  await page.mouse.move(ruler.x + 95, ruler.y + ruler.height / 2);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await page.getByTestId('studio-punch').click();

  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await expect(page.getByTestId('studio-state')).toHaveText('Ready', { timeout: 15_000 });
  await expect(page.getByTestId('studio-clip')).toHaveCount(3);
});

test('studio: a track ducks while another one plays (sidechain)', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mixer').click();
  const first = page.getByTestId('mixer-strip').nth(0);
  await first.getByTestId('mixer-insert-add').selectOption({ label: 'Ducking' });
  await expect(first.getByTestId('mixer-insert-add')).toHaveValue('');
  const key = first.getByTestId('mixer-insert-key').getByRole('combobox');
  await key.selectOption({ index: 1 });
  await expect(key).not.toHaveValue('');
  // the other track cannot be driven by this one now: the sound would go round
  const second = page.getByTestId('mixer-strip').nth(1);
  await second.getByTestId('mixer-insert-add').selectOption({ label: 'Gate' });
  await second.getByTestId('mixer-insert-key').getByRole('combobox').selectOption({ index: 1 });
  await expect(page.getByText('the sound would go round in a loop')).toBeVisible();
});

test('studio: where the sound goes – in sentences, and as a matrix in pro mode', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mixer').click();
  await page.getByTestId('mixer-add-bus').click();
  await page.getByTestId('mixer-routing').click();
  await expect(page.getByTestId('routing-route')).toHaveCount(2);
  await expect(page.getByTestId('routing-route').first()).toContainText('→ Mix');
  await page.getByTestId('mode-pro').click();
  const send = page.getByTestId('routing-send');
  await expect(send).toHaveAttribute('aria-pressed', 'false');
  await send.click();
  await expect(send).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('routing-matrix')).toContainText('Bus 1');
});

test('studio: a VCA fader in pro mode, followed by a track', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mixer').click();
  await expect(page.getByTestId('mixer-add-vca')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('mixer-add-vca').click();
  await expect(page.getByTestId('mixer-vca')).toHaveCount(1);
  await page.getByTestId('mixer-vca-choose').selectOption({ label: 'VCA 1' });
  await expect(page.getByTestId('mixer-vca-choose')).not.toHaveValue('');
  await page.getByTestId('mixer-vca-mute').click();
  await expect(page.getByTestId('mixer-vca-mute')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('mixer-vca-remove').click();
  await expect(page.getByTestId('mixer-vca-choose')).toHaveCount(0);
});

test('studio: the mix checked in mono, a track heard alone in pro mode – the song stays as it is', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mixer').click();
  await page.getByTestId('mixer-mono').getByRole('switch').check();
  await expect(page.getByTestId('mixer-dim')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('mixer-dim').getByRole('switch').check();
  await page.getByTestId('mixer-alone').click();
  await expect(page.getByTestId('mixer-alone')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('mixer-solo')).toHaveAttribute('aria-pressed', 'false');
  // away from the mixer and back: heard as it is again
  await page.getByTestId('mixer').getByRole('link').first().click();
  await page.getByTestId('studio-mixer').click();
  await expect(page.getByTestId('mixer-mono').getByRole('switch')).not.toBeChecked();
  await expect(page.getByTestId('mixer-alone')).toHaveAttribute('aria-pressed', 'false');
});

test('studio: a snapshot kept, the song changed, and back to it', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-snapshots').click();
  await page.getByTestId('snapshot-name').fill('Before');
  await page.getByTestId('snapshot-take').click();
  await expect(page.getByTestId('snapshot')).toContainText('Before');
  await page.getByTestId('snapshots').getByRole('link').first().click();
  await page.getByTestId('studio-add-instrument').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
  await page.getByTestId('studio-snapshots').click();
  await page.getByTestId('snapshot-restore').click();
  await page.getByTestId('snapshots').getByRole('link').first().click();
  await expect(page.getByTestId('studio-track')).toHaveCount(1);
  await page.getByTestId('studio-undo').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
});

test('studio: a song saved as a .tonwerk file and opened again as a new song', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(1500);
  await page.getByTestId('studio-stop').click();
  await expect(page.getByTestId('studio-clip')).toHaveCount(1);
  await page.getByTestId('studio-snapshots').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('snapshots-save-file').click()]);
  expect(download.suggestedFilename()).toMatch(/\.tonwerk$/);
  const path = await download.path();

  await page.getByRole('link', { name: 'Back to the song' }).click();
  await page.getByRole('link', { name: 'Your songs' }).click();
  await page.getByTestId('studio-open-file').click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByTestId('snapshots-choose-file').click()]);
  await chooser.setFiles(path);
  await expect(page).toHaveURL(/\/studio\/song$/);
  await expect(page.getByTestId('studio-clip')).toHaveCount(1);
  await page.getByRole('link', { name: 'Your songs' }).click();
  await expect(page.getByTestId('studio-list').getByRole('listitem')).toHaveCount(2);
});

test('studio: audio tools on a recording – louder, backwards, the quiet cut out, each one undo', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(3500);
  await page.getByTestId('studio-stop').click();
  const clips = page.getByTestId('studio-clip');
  await clips.first().click();
  await page.getByTestId('studio-normalise').click();
  await page.getByTestId('studio-reverse').click();
  await expect(clips).toHaveCount(1);
  await clips.first().click();
  // Chrome's fake microphone beeps once a second: the pauses between go
  await page.getByTestId('studio-strip').click();
  await expect.poll(() => clips.count()).toBeGreaterThan(1);
  await page.getByTestId('studio-undo').click();
  await expect(clips).toHaveCount(1);
});

test('studio: a recording slower and a semitone higher', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(2000);
  await page.getByTestId('studio-stop').click();
  const clip = page.getByTestId('studio-clip');
  // none for a moment while another clip takes its place
  const width = async () => (await clip.first().boundingBox())?.width ?? 0;
  const before = await width();
  await clip.first().click();
  await page.getByTestId('studio-slower').click();
  await expect.poll(width).toBeGreaterThan(before * 1.05);
  await page.getByTestId('studio-higher').click();
  // worked out: only then there is something to undo
  await expect(page.getByTestId('studio-higher')).toBeEnabled();
  await expect(clip).toHaveCount(1);
  await page.getByTestId('studio-undo').click();
  await page.getByTestId('studio-undo').click();
  await expect.poll(width).toBeCloseTo(before, 0);
});

test('studio: a recording put on the beat – cut at its attacks', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(3500);
  await page.getByTestId('studio-stop').click();
  const clips = page.getByTestId('studio-clip');
  await clips.first().click();
  // Chrome's fake microphone beeps once a second: a piece for each beep
  await page.getByTestId('studio-quantise').click();
  await expect.poll(() => clips.count()).toBeGreaterThan(1);
  await page.getByTestId('studio-undo').click();
  await expect(clips).toHaveCount(1);
});

test('studio: the tempo changed from a bar on, gliding there in pro mode', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  const ruler = await boxOf(page.getByTestId('studio-ruler'));
  // at 120 BPM and 40 pixels a second a bar is 80 pixels: the playhead into bar 3
  await page.mouse.click(ruler.x + 165, ruler.y + ruler.height / 2);
  await expect(page.getByTestId('studio-tempo-panel')).toContainText('bar 3');
  await page.getByTestId('studio-tempo-down').click();
  await expect(page.getByTestId('studio-tempo-here')).toHaveText('115 beats per minute');
  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('studio-tempo-list').getByRole('listitem')).toHaveCount(2);
  await page.getByTestId('studio-tempo-ramp').getByRole('switch').check();
  await page.getByTestId('studio-tempo-remove').click();
  await expect(page.getByTestId('studio-tempo-list')).toHaveCount(0);
});

test('studio: a recording follows a new tempo by itself', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(2000);
  await page.getByTestId('studio-stop').click();
  const clip = page.getByTestId('studio-clip').first();
  const width = async () => (await clip.boundingBox())!.width;
  const before = await width();
  await page.getByTestId('studio-start').click();
  // 20 BPM slower: the same beats last longer, and so does the recording
  for (let i = 0; i < 4; i++) {
    await page.getByTestId('studio-tempo-down').click();
  }
  await expect.poll(width, { timeout: 10_000 }).toBeGreaterThan(before * 1.1);
});

test('studio: the tempo follows a take played without a click, its bars corrected in pro mode', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(6500);
  await page.getByTestId('studio-stop').click();
  await page.getByTestId('studio-clip').first().click();
  // Chrome's fake microphone beeps once a second, on Linux twice: 60 or 120 beats a minute, a tempo for each bar
  await page.getByTestId('studio-smart-tempo').click();
  await page.getByTestId('mode-pro').click();
  const events = page.getByTestId('studio-tempo-event');
  await expect.poll(() => events.count()).toBeGreaterThan(1);
  // the bar before the first beep, if there is one, keeps its tempo
  await expect(events.last()).toHaveText(/^(59|60|61|119|120|121) /);
  const last = await events.last().textContent();
  await page.getByTestId('studio-tempo-event-up').last().click();
  await expect(events.last()).not.toHaveText(last!);
});

test('studio: a sung clip in tune – by a slider, and note by note in pro mode', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-file').click();
  await (await chooser).setFiles([{ name: 'Tone.wav', mimeType: 'audio/wav', buffer: toneWav() }]);
  const clips = page.getByTestId('studio-clip');
  await clips.first().click();
  await page.getByTestId('studio-tune').click();
  await expect(clips).toHaveCount(1);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('studio-tune-load').click();
  // the file is an A at 440 Hz: one note, right on it
  await expect(page.getByTestId('studio-tune-note')).toHaveCount(1);
  await expect(page.getByTestId('studio-tune-note')).toContainText('A4');
  await page.getByTestId('studio-tune-up').click();
  await expect(page.getByTestId('studio-tune-target')).toHaveText('A♯4');
  await page.getByTestId('studio-tune-shorter').click();
  await expect(page.getByTestId('studio-tune-length')).toHaveText('90 %');
  await page.getByTestId('studio-tune-apply').click();
  await expect(page.getByTestId('studio-tune-load')).toBeVisible();
  await page.getByTestId('studio-undo').click();
  await expect(clips).toHaveCount(1);
});

test('studio: tracks in a folder, folded into one row, its fader in the mixer', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-add-instrument').click();
  const tracks = page.getByTestId('studio-track');
  await expect(tracks).toHaveCount(2);
  await tracks.nth(0).getByTestId('studio-place').click();
  await page.getByTestId('studio-folder-add').click();
  await expect(tracks).toHaveCount(3);
  await tracks.nth(2).getByTestId('studio-place').click();
  await page.getByTestId('studio-folder-put').click();
  await tracks.nth(0).getByTestId('studio-place').click();
  await page.getByTestId('studio-folder-name').fill('Keys');
  await page.getByTestId('studio-folder-name').press('Enter');
  await expect(tracks.nth(0)).toContainText('Keys');
  await page.getByTestId('studio-fold').click();
  await expect(tracks).toHaveCount(1);
  await page.getByTestId('studio-mixer').click();
  await expect(page.getByTestId('mixer-strip').filter({ hasText: 'Keys' }).getByTestId('mixer-solo')).toBeVisible();
});

test('studio: a track frozen in pro mode still plays, and can be changed', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-file').click();
  await (await chooser).setFiles([{ name: 'Tone.wav', mimeType: 'audio/wav', buffer: toneWav() }]);
  await expect(page.getByTestId('studio-clip')).toHaveCount(1);
  await expect(page.getByTestId('studio-freeze')).toHaveCount(0);
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('studio-freeze').click();
  await expect(page.getByTestId('studio-freeze')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('studio-play').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Playing');
});

test('mixer: knobs in plain words in simple mode, a knob of your own in pro mode', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mixer').click();
  const room = page.getByTestId('mixer-smart').filter({ hasText: 'Room' });
  await room.getByRole('slider').fill('50');
  // the reverb it needs came by itself
  await expect(page.getByTestId('mixer-strip').first()).toContainText('Reverb');
  await expect(room).toContainText('50');
  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('mixer-control')).toHaveCount(1);
  await page.getByTestId('mixer-control-add').first().click();
  await page.getByTestId('mixer-control-name').fill('Width');
  await page.getByTestId('mixer-control-map-add').click();
  await page.getByTestId('mixer-control-save').click();
  await expect(page.getByTestId('mixer-control')).toHaveCount(2);
  await expect(page.getByTestId('mixer-control').nth(1)).toContainText('Width');
});

test('studio: the song mastered in one step – a character, and in pro mode the chain on the master', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('studio-mastering').click();
  await page.getByTestId('mastering-character-warm').click();
  await page.getByTestId('mastering-apply').click();
  await expect(page.getByTestId('mastering-now')).toContainText('Warm');
  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('mastering-chain').getByRole('listitem')).toHaveCount(3);
  await page.getByTestId('mastering-target--16').click();
  await page.getByTestId('mastering-apply').click();
  await expect(page.getByTestId('mastering-apply')).toBeEnabled();
  await page.getByTestId('mastering-mixer').click();
  await expect(page.getByTestId('mixer-master')).toContainText('Limiter');
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await page.getByTestId('studio-mastering').click();
  await page.getByTestId('mastering-off').click();
  await expect(page.getByTestId('mastering-now')).toHaveCount(0);
});

test('beat maker: a beat for a new song, tapped while it plays, found again in the studio', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('tile-beat-maker.open').click();
  await page.getByTestId('beat-begin-rock').click();
  await expect(page.getByTestId('beat-row')).toHaveCount(5);
  const kick = page.getByTestId('beat-kick-0');
  await expect(kick).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('beat-play').click();
  await expect(page.getByTestId('beat-play')).toContainText('Stop');
  await kick.click();
  await expect(kick).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('beat-undo').click();
  await expect(kick).toHaveAttribute('aria-pressed', 'true');
  // by keyboard: the next step
  await kick.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('beat-kick-1')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('mode-pro').click();
  await expect(page.getByTestId('beat-row')).toHaveCount(9);
  await page.getByTestId('beat-length-2').click();
  await expect(page.getByTestId('beat-kick-16')).toHaveAttribute('aria-pressed', 'true');

  // through the song: 16 bars, the second part with a variation of its own
  await page.getByTestId('beat-length-1').click();
  await page.getByTestId('beat-through').click();
  await expect(page.getByTestId('beat-part')).toHaveCount(2);
  await page.getByTestId('beat-part').nth(1).selectOption({ label: 'New variation B' });
  await expect(page.getByTestId('beat-show-B')).toBeVisible();
  await page.getByTestId('beat-snare-0').click();
  await page.getByTestId('beat-show-A').click();
  await expect(page.getByTestId('beat-snare-0')).toHaveAttribute('aria-pressed', 'false');

  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-notes')).toHaveCount(16);
  await page.getByTestId('studio-notes').first().dblclick();
  await expect(page.getByTestId('beat-grid')).toBeVisible();
});

test('song templates: a rock band in one tap, taken back in one step; in pro mode a song and a track of one’s own', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-templates').click();
  await expect(page.getByTestId('templates-keep')).toHaveCount(0);
  await page.getByTestId('template-rock').click();
  await expect(page.getByTestId('studio-title')).toHaveValue('Rock band');
  await expect(page.getByTestId('studio-track')).toHaveCount(4);
  await expect(page.getByTestId('studio-notes')).toHaveCount(40);
  await expect(page.getByText('The next recording goes into Electric guitar')).toBeVisible();

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('studio-add-template').click();
  await page.getByTestId('template-name').fill('My band');
  await page.getByTestId('template-keep-song').click();
  await page.getByTestId('template-keep-track').nth(2).click();
  await page.getByTestId('templates-own-track').getByTestId('template-use').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(5);
  await page.getByTestId('studio-undo').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(4);
  await page.getByTestId('studio-undo').click();
  await expect(page.getByTestId('studio-track')).toHaveCount(0);

  await page.getByTestId('studio-add-template').click();
  await page.getByTestId('templates-own-song').getByTestId('template-use').click();
  await expect(page.getByTestId('studio-title')).toHaveValue('My band');
  await expect(page.getByTestId('studio-track')).toHaveCount(4);
});

test('loops: heard, added to a song, one exchanged in a part, and in pro mode a clip kept as a loop', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-loops').click();
  const bass = page.getByTestId('loops-bass');
  await bass.getByTestId('loop-hear').first().click();
  await expect(bass.getByTestId('loop-hear').first()).toHaveAttribute('aria-pressed', 'true');
  await bass.getByTestId('loop-hear').first().click();
  await expect(bass.getByTestId('loop-hear').first()).toHaveAttribute('aria-pressed', 'false');

  // 16 bars: four times four
  await bass.getByTestId('loop-add').first().click();
  await page.getByTestId('loops-drums').getByTestId('loop-add').first().click();
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
  await expect(page.getByTestId('studio-notes')).toHaveCount(4 + 16);

  // the part at the start of the song: only its bass is another one
  await page.getByTestId('studio-part-add').click();
  await page.getByTestId('studio-loops').click();
  await page.getByTestId('loops-where').selectOption({ index: 1 });
  await page.getByTestId('loops-bass').getByTestId('loop-add').nth(1).click();
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
  await expect(page.getByTestId('studio-notes').first()).toHaveAccessibleName(/Strolling bass/);
  await expect(page.getByTestId('studio-notes').nth(3)).toHaveAccessibleName(/Bouncing bass/);

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('studio-notes').first().click();
  await page.getByTestId('studio-clip-loop').click();
  await page.getByTestId('studio-loops').click();
  await page.getByTestId('loops-mood-own').click();
  await expect(page.getByTestId('loop-rename')).toHaveValue('Bass – Strolling bass');
});

test('loops: a recording kept as a loop in pro mode, and laid through the song', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await page.waitForTimeout(2000);
  await page.getByTestId('studio-stop').click();
  const clips = page.getByTestId('studio-clip');
  await expect(clips).toHaveCount(1);
  await page.getByTestId('mode-pro').click();
  await clips.first().click();
  await page.getByTestId('studio-clip-loop').click();
  await expect(page.getByText('Kept as a loop of your own.')).toBeVisible();

  await page.getByTestId('studio-loops').click();
  await page.getByTestId('loops-mood-own').click();
  await page.getByTestId('loops-key').selectOption({ index: 2 });
  await page.getByTestId('loop-hear').click();
  await expect(page.getByTestId('loop-hear')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('loop-add').click();
  await expect(page.getByText('Added to the song.')).toBeVisible();
  // a beat: it keeps its pitch
  await page.getByTestId('loop-in-key').getByRole('switch').uncheck();
  await expect(page.getByTestId('loop-add')).toBeEnabled();
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
  await expect.poll(() => clips.count()).toBeGreaterThan(2);
});

test('chords of the song: tapped a bar each, repeated, changed – and in pro mode written as text', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-chords').click();
  const row = page.getByTestId('studio-chord');
  for (const [i, chord] of ['C', 'G', 'Am', 'F'].entries()) {
    await page.getByTestId(`studio-chord-${chord}`).click();
    await expect(page.getByTestId('studio-chord-now')).toContainText(`Bar ${i + 2}`);
  }
  await expect(row).toHaveText(['C', 'G', 'Am', 'F']);
  await page.getByTestId('studio-chord-repeat').click();
  await expect(row).toHaveCount(16);
  await row.nth(1).click();
  await page.getByTestId('studio-chord-Em').click();
  await expect(row.nth(1)).toHaveText('Em');
  await page.getByTestId('studio-undo').click();
  await expect(row.nth(1)).toHaveText('G');

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('studio-chord-text').fill('D | Hm | G A7');
  await page.getByTestId('studio-chord-apply').click();
  await expect(row).toHaveText(['D', 'Bm', 'G', 'A7']);
  await row.nth(1).focus();
  await page.keyboard.press('Delete');
  await expect(row).toHaveText(['D', 'G', 'A7']);
});

test('clip launcher: parts of the song as scenes, started on the next bar – in pro mode a track at a time', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-band').click();
  await page.getByTestId('band-play').click();
  await expect(page.getByTestId('band-play')).toContainText('Stop');
  await page.getByTestId('band-play').click();
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await page.getByTestId('studio-jam').click();
  const scenes = page.getByTestId('clip-launcher-scene');
  await expect(scenes.first()).toContainText('bars 1–8');
  await scenes.first().click();
  await expect(scenes.first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('clip-launcher-stop').click();
  await expect(page.getByTestId('clip-launcher-stop')).toBeDisabled();

  await page.getByTestId('mode-pro').click();
  const slots = page.getByTestId('clip-launcher-slot');
  await expect(slots).toHaveCount(3 * (await scenes.count()));
  await slots.first().click();
  await expect(slots.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(slots.nth(1)).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('clip-launcher-stop-track').first().click();
  await expect(slots.first()).toHaveAttribute('aria-pressed', 'false');

  // the jam recorded: after the end of the song, a part for the scene – begun in silence, or the bar that still plays is in it
  await expect(page.getByTestId('clip-launcher-stop')).toBeDisabled();
  const parts = await scenes.count();
  await page.getByTestId('clip-launcher-record').click();
  await expect(page.getByTestId('clip-launcher-recording')).toBeVisible();
  await scenes.nth(1).click();
  await expect(scenes.nth(1)).toHaveClass(/primary/);
  await page.getByTestId('clip-launcher-keep').click();
  await expect(page.getByText(/The jam is in the song from bar \d+ on\./)).toBeVisible();
  await expect.poll(() => scenes.count()).toBeGreaterThan(parts);
  await expect(scenes.nth(parts)).toContainText(await scenes.nth(1).innerText());
});

test('a song made easier: key, chords and notes, and back again', async ({ page }) => {
  await page.goto('/scripting');
  await page.getByTestId('script-code').fill(`const t = tw.addTrack('Piano', 'piano')
t.add(...[68, 70, 72, 73, 75, 73, 72, 70].map((note, i) => ({ start: i / 4, length: 0.25, note })), { start: 2, length: 2, note: 68 })
tw.run('chord.write', { chords: [{ tick: 0, chord: 'Abmaj7' }] })`);
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-undo')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'To the studio' }).click();
  const chord = page.getByTestId('studio-chord');
  await expect(chord).toHaveText('A♭maj7');

  await page.getByTestId('studio-simpler').click();
  await page.getByTestId('simpler-make').click();
  const done = page.getByTestId('simpler-done');
  await expect(done).toContainText('It is in G now');
  await expect(done).toContainText('5 notes instead of 9');
  await page.getByTestId('simpler-make').click();
  await expect(done).toContainText('that easy already');
  // pro mode: only what is switched on
  await page.getByTestId('mode-pro').click();
  await page.getByRole('switch', { name: 'Fewer notes' }).click();
  await page.getByTestId('simpler-level-easiest').click();
  await page.getByTestId('simpler-make').click();
  await expect(done).toContainText('that easy already');
  await page.getByRole('switch', { name: 'Fewer notes' }).click();
  await page.getByTestId('simpler-make').click();
  await expect(done).toContainText('3 notes instead of 5');
  await page.getByTestId('simpler-undo').click();
  await expect(done).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(chord).toHaveText('G');
});

test('notes from a recording: a file becomes a tab beside it, written anew for a bass', async ({ page }) => {
  test.slow(); // the model is computed by the processor
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-transcribe').click();
  await expect(page.getByTestId('transcribe-make')).toHaveCount(0);
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('transcribe-file').click();
  await (await chooser).setFiles({ name: 'Riff.wav', mimeType: 'audio/wav', buffer: riffWav() });
  await page.getByTestId('transcribe-make').click();
  const done = page.getByTestId('transcribe-done');
  await expect(done).toContainText('8 notes written', { timeout: 60_000 });
  // heard already: another instrument at once, in place of the first
  await page.getByTestId('transcribe-instrument').selectOption('bass');
  await page.getByTestId('transcribe-make').click();
  await expect(done).toContainText('8 notes written');
  await page.getByTestId('transcribe-hear-notes').click();
  await page.getByRole('link', { name: 'To the song' }).click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
  await expect(page.getByTestId('studio-track').nth(1)).toContainText('Riff – notes');
});

test('split a song: says what it loads, loads it only when asked, and tells when that fails', async ({ page }) => {
  const asked: string[] = [];
  await page.route('https://huggingface.co/**', (route) => {
    asked.push(route.request().url());
    return route.fulfill({ body: 'not the model', headers: { 'access-control-allow-origin': '*' } });
  });
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-stem-split').click();
  const model = page.getByTestId('stem-split-model');
  await expect(model).toContainText('79 MB');
  await expect(model).toContainText('huggingface.co');
  await expect(page.getByTestId('stem-split-make')).toHaveCount(0);
  expect(asked).toEqual([]);
  await page.getByTestId('stem-split-fetch').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'could not be loaded' })).toBeVisible();
  expect(asked).toHaveLength(1);
  await expect(page.getByTestId('stem-split-fetch')).toBeEnabled();
});

test('tune and chords: words become a tune, the tune gets other chords, in the studio too', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-songwriting').click();
  // nothing to find chords for yet
  await expect(page.getByTestId('songwriting-chords')).toHaveCount(0);
  await page.getByTestId('songwriting-words').fill('Rain falls on the town\nand I walk alone\n\nSing with me tonight\nuntil the morning');
  await page.getByTestId('songwriting-tune').click();
  await expect(page.getByTestId('songwriting-tune')).toContainText('Another tune');
  const found = page.getByTestId('songwriting-found');
  await expect(found).toHaveText('C | G | Am | F | C | G | Am | C');
  await page.getByTestId('songwriting-chords').click();
  await expect(found).not.toHaveText('C | G | Am | F | C | G | Am | C');
  await page.getByTestId('songwriting-play').click();
  await expect(page.getByTestId('songwriting-play')).toContainText('Stop');
  await page.getByTestId('songwriting-play').click();
  await expect(page.getByTestId('songwriting-play')).toContainText('Play the song');

  // the tune, and a piano for its chords
  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
  await expect(page.getByTestId('studio-part')).toHaveCount(2);
  const row = page.getByTestId('studio-chord');
  const before = await row.allInnerTexts();
  await page.getByTestId('studio-add-chords').click();
  await page.getByTestId('studio-chord-find').click();
  await expect.poll(() => row.allInnerTexts()).not.toEqual(before);
});

test('band: plays to the chords with one tap, changes by part and with the chords, and leaves edited notes alone', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-band').click();
  await page.getByTestId('band-play').click();
  await expect(page.getByTestId('band-play')).toContainText('Stop');
  await page.getByTestId('band-play').click();
  await page.getByTestId('band-where').selectOption({ index: 2 });
  await page.getByTestId('band-style-funk').click();
  await expect(page.getByTestId('band-style-funk')).toHaveAttribute('aria-checked', 'true');
  // the pad by keyboard: louder
  const loud = page.getByRole('slider', { name: 'How loud they play' });
  const before = Number(await loud.inputValue());
  await loud.press('ArrowUp');
  await expect.poll(async () => Number(await loud.inputValue())).toBeGreaterThan(before);

  await page.getByRole('link', { name: 'Back to the song' }).click();
  const notes = page.getByTestId('studio-notes');
  await expect(page.getByTestId('studio-track')).toHaveCount(3);
  await expect(notes).toHaveCount(6);
  await expect(notes.nth(1)).toHaveAccessibleName(/Funk/);
  // another chord: the piano plays another one
  const piano = () => notes.nth(4).innerHTML();
  const was = await piano();
  await page.getByTestId('studio-add-chords').click();
  await page.getByTestId('studio-chord-Em').click();
  await expect(page.getByTestId('studio-chord').first()).toHaveText('Em');
  expect(await piano()).not.toBe(was);
  await page.getByTestId('studio-undo').click();
  await expect(page.getByTestId('studio-chord').first()).toHaveText('C');
  expect(await piano()).toBe(was);
});

test('note helpers: switched on over the keys, in pro mode a row to put in order, each step undone', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-add-instrument').click();
  await page.getByTestId('note-effect-midi-effects.arp').getByRole('switch').check();
  await page.getByTestId('note-effect-midi-effects.chords').getByRole('switch').check();
  await page.getByTestId('note-effect-midi-effects.arp').getByTestId('note-effect-preset').selectOption({ label: 'Two octaves' });

  await page.getByTestId('mode-pro').click();
  const row = page.getByTestId('note-effect');
  await expect(row).toHaveCount(2);
  // chords first, whatever was switched on first
  await expect(row.nth(0)).toContainText('Chords from one key');
  await row.nth(1).getByTestId('note-effect-earlier').click();
  await expect(row.nth(0)).toContainText('Arpeggiator');
  await page.getByTestId('studio-undo').click();
  await expect(row.nth(0)).toContainText('Chords from one key');
  await row.nth(0).getByTestId('note-effect-remove').click();
  await expect(row).toHaveCount(1);
  await page.getByTestId('note-effect-add').selectOption({ label: 'No wrong notes' });
  await expect(row).toHaveCount(2);
});
