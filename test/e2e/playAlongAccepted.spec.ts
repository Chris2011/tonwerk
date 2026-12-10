import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { BAND_NOTE, bandSong } from '../fixtures/bandSong';
import { fakeMidiKeyboard } from '../fixtures/midiKeyboard';
import { expectAllHit, openPlayAlong, playOnMidi } from '../fixtures/playAlongPage';
import { pluckedString, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';

/**
 * Acceptance of play-along (MASTERPLAN 7.5, 7.5c): one song on guitar, MIDI keyboard and e-drums – sung in
 * `playAlongSung.spec.ts`, which needs another fake microphone –, in levels 1, 3 and 5, and the worst bars practised.
 */

/** The open A string (A2) plucked every 400 ms, as the fake microphone (Chrome plays it in a loop). */
const PLUCK = Math.round(0.4 * SAMPLE_RATE);
const pluck = pluckedString(110, PLUCK);
const wav = join(tmpdir(), 'tonwerk-accepted-a-string.wav');
writeFileSync(
  wav,
  writeWav(
    Float32Array.from({ length: 10 * PLUCK }, (_, i) => 0.5 * pluck[i % PLUCK]!),
    SAMPLE_RATE,
  ),
);

test.use({
  permissions: ['microphone'],
  launchOptions: {
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`],
  },
});
test.beforeEach(({ page }) => page.addInitScript(fakeMidiKeyboard));

test('acceptance 7.5: the same song on the guitar (microphone), a MIDI keyboard and e-drums', async ({ page }) => {
  test.setTimeout(120_000);
  await openPlayAlong(page, 'same-song.mid', bandSong());
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  const PLAYERS = [
    { track: 'Guitar', input: 'play-guitar.microphone', view: 'note-highway' },
    { track: 'Piano', input: 'play-keys.midi', view: 'falling-notes' },
    { track: 'Drums', input: 'play-drums.midi', view: 'drum-lanes' },
  ] as const;
  for (const { track, input, view } of PLAYERS) {
    await test.step(track, async () => {
      await page.getByTestId('play-along-track').selectOption({ label: track });
      await page.getByTestId('play-along-input').selectOption(input);
      await expect(page.getByTestId(view)).toBeVisible();
      await page.getByTestId('play-along-start').click();
      await expect(page.getByTestId('play-along-stop')).toBeVisible();
      if (input !== 'play-guitar.microphone') {
        await playOnMidi(page, [BAND_NOTE[track]]);
      }
      await expectAllHit(page, 3);
    });
  }
});

/** A bar of four C major chords on the piano, as alphaTex; our own. */
const CHORDS = String.raw`\title "Four Chords" \tempo 120 \track "Piano" \instrument 0 \staff {score} (C4 E4 G4).4 (C4 E4 G4).4 (C4 E4 G4).4 (C4 E4 G4).4`;

test('acceptance 7.5c: the same song in levels 1, 3 and 5 – one note a bar, power chords, as written', async ({ page }) => {
  test.setTimeout(90_000);
  await openPlayAlong(page, 'four-chords.atex', CHORDS);
  await page.getByTestId('play-along-input').selectOption('play-keys.midi');
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  const LEVELS = [
    { level: 1, notes: [60], targets: 1 },
    { level: 3, notes: [60, 67], targets: 4 },
    { level: 5, notes: [60, 64, 67], targets: 4 },
  ];
  for (const { level, notes, targets } of LEVELS) {
    await test.step(`level ${level}`, async () => {
      await page.getByTestId(`play-along-level-${level}`).click();
      await expect(page.getByTestId('falling-note')).toHaveCount(notes.length * targets);
      await page.getByTestId('play-along-start').click();
      await expect(page.getByTestId('play-along-stop')).toBeVisible();
      await playOnMidi(page, notes);
      await expectAllHit(page, targets);
    });
  }
});

/** Four bars: one note, four notes, one, one – nobody plays, so bar 2 is the worst. */
const BARS = String.raw`\title "Worst Bar" \tempo 160 \track "Piano" \instrument 0 \staff {score} C4.1 | D4.4 D4.4 D4.4 D4.4 | E4.1 | F4.1`;

test('acceptance 7.5c: "practise these bars" loops the worst bar and the next, and nothing else', async ({ page }) => {
  test.setTimeout(90_000);
  await openPlayAlong(page, 'worst-bar.atex', BARS);
  await page.getByTestId('play-along-input').selectOption('play-keys.midi');
  await expect(page.getByTestId('play-along-backing')).toHaveAttribute('data-backing', 'ready');
  await page.getByTestId('play-along-start').click();
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 30_000 });
  await expect(result.getByTestId('result-missed')).toHaveText('7');
  await result.getByTestId('result-practise').click();
  await expect(page.getByRole('switch', { name: 'Loop' })).toBeChecked();
  await expect(page.getByTestId('play-along-loop-from').locator('option:checked')).toHaveText('2');
  await expect(page.getByTestId('play-along-loop-to').locator('option:checked')).toHaveText('3');

  // the loop plays just those two bars: five notes, not seven
  await page.getByTestId('play-along-start').click();
  await expect(page.getByTestId('play-along-passes')).toHaveText(/^1 pass done/, { timeout: 30_000 });
  await expect(result.getByTestId('result-missed')).toHaveText('5');
  await page.getByTestId('play-along-stop').click();
});
