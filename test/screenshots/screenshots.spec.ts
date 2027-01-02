import { riffWav } from '../fixtures/riff';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { pluckedString, SAMPLE_RATE } from '../fixtures/signals';
import { writeWav } from '../fixtures/wav';
import { differs } from './differs';

/**
 * The pictures of the README and the plugin pages (`npm run screenshots`, config `playwright.screenshots.config.ts`).
 * Each test sets up a page the way a user would, then takes its picture into `docs/screenshots/`.
 */
/** Fewer visibly different pixels are no change. */
const SAME = 500;
/** … where something moves all the time: a needle, notes on their way. */
const SAME_MOVING = 20_000;

/** Waits until all is loaded and the page keeps its height: half a page is cut off below, and looks like a change. */
async function settled(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  const height = () => page.evaluate(() => document.documentElement.scrollHeight);
  for (let last = -1, now = await height(); now !== last; now = await height()) {
    last = now;
    await page.waitForTimeout(500);
  }
}

/** A whole page, or one element. The picture in the repository stays as it is unless there is something new to see. */
async function shot(target: Page | Locator, name: string, same = SAME) {
  const path = `docs/screenshots/${name}.png`;
  const whole = 'goto' in target;
  const page = whole ? target : target.page();
  const window = page.viewportSize()!;
  await settled(page);
  if (whole) {
    // As tall as the page, so nothing scrolls – a full-page capture misplaces the sticky header and panels.
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: window.width, height });
  }
  const now = await target.screenshot({ animations: 'disabled' });
  await page.setViewportSize(window);
  if (!existsSync(path) || (await differs(page, readFileSync(path), now)) > same) {
    writeFileSync(path, now);
  }
}

async function addSongs(page: Page, files: string[]) {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(files);
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(files.length);
  // Without the "Added …" messages.
  await page.reload();
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(files.length);
}

/** Opens a song from the library and waits until the player can play it. */
async function openSong(page: Page, title: string) {
  await page
    .getByTestId('library-list')
    .getByRole('listitem')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Play', exact: true })
    .click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 20_000 });
}

test('home', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-testid^="tile-"]').first()).toBeVisible();
  await shot(page, 'home');
});

test('tuner', async ({ page }) => {
  await page.goto('/tuner');
  await page.getByTestId('tour').getByRole('button', { name: 'Skip' }).click();
  await page.getByTestId('tuner-toggle').click();
  await expect(page.getByTestId('tuner-note')).toHaveText('A2', { timeout: 10_000 });
  await expect(page.getByTestId('tuner-guidance')).toContainText('In tune');
  await shot(page, 'tuner', SAME_MOVING);
});

test('metronome', async ({ page }) => {
  await page.goto('/metronome-ui');
  await expect(page.getByTestId('metronome-bpm')).toBeVisible();
  await shot(page, 'metronome');
});

test('song library, tab player and fretboard', async ({ page }) => {
  await addSongs(page, ['test/fixtures/alphatex/band.atex', 'test/fixtures/guitarpro/riff.gp', 'test/fixtures/musicxml/melody.musicxml']);
  await shot(page, 'library');

  await openSong(page, 'Fixture Band');
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('display-both').click();
  await page.getByTestId('note-names').getByRole('switch').check();
  const play = page.getByTestId('tab-player-play');
  await play.click();
  await expect(page.getByTestId('fretboard-note').first()).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1200);
  await play.click();
  await shot(page, 'tab-player');
  await shot(page.getByTestId('fretboard'), 'fretboard');
});

test('tab player on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addSongs(page, ['test/fixtures/guitarpro/riff.gp']);
  await openSong(page, 'Fixture Riff');
  await shot(page, 'tab-player-phone');
});

test('learning path', async ({ page }) => {
  await page.goto('/learn-path');
  await expect(page.getByTestId('learn-stats')).toBeVisible();
  await shot(page, 'learn-path');
  await page.goto('/learn-path/learn-piano.treble/c-to-g');
  await page.getByTestId('exercise-next').click(); // past the new notes, to the first question
  await expect(page.getByTestId('note-staff')).toBeVisible();
  await shot(page, 'learn-path-exercise');
});

test('progress', async ({ page }) => {
  // a fixed day: the week's names under the chart move on otherwise
  await page.clock.setFixedTime('2026-12-24T12:00:00');
  await page.goto('/progress');
  await expect(page.getByTestId('progress-today-minutes')).toBeVisible();
  await shot(page, 'progress');
});

test('glossary', async ({ page }) => {
  await page.goto('/glossary');
  await expect(page.getByTestId('glossary-list').getByRole('listitem').first()).toBeVisible();
  await shot(page, 'glossary');
});

test('settings with the language choice', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot(page, 'settings');
});

/** A song as alphaTex, added through the library's file picker; our own. */
async function addText(page: Page, name: string, text: string) {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name, mimeType: '', buffer: Buffer.from(text) });
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(1);
  await page.reload();
}

test('keys', async ({ page }) => {
  await page.goto('/keys/G');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot(page, 'keys');
});

test('chord library', async ({ page }) => {
  await page.goto('/chord-library/Am');
  await expect(page.getByTestId('chord-shapes').getByRole('img').first()).toBeVisible();
  await shot(page, 'chord-library');
});

test('chord sheet', async ({ page }) => {
  await addSongs(page, ['test/fixtures/chordpro/lantern.cho']);
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Chords' }).click();
  await expect(page.getByTestId('chord-sheet-lines')).toBeVisible();
  await shot(page, 'chord-sheets');
});

test('play along on the keys', async ({ page }) => {
  const song = String.raw`\title "Morning Walk" \tempo 90 \track "Piano" \instrument 0 \staff {score} C4.4 E4.4 G4.4 E4.4 | D4.4 F4.4 A4.4 F4.4 | E4.4 G4.4 C5.2`;
  await addText(page, 'morning-walk.atex', song);
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByTestId('play-along-start')).toBeEnabled({ timeout: 20_000 });
  // on the screen keyboard, a moment after the start: the notes on their way down
  await page.getByTestId('play-along-input').selectOption('play-keys.screen');
  await page.getByTestId('play-along-start').click();
  await page.waitForTimeout(1500);
  await shot(page, 'play-along', SAME_MOVING);
});

test('play along on the guitar: the note highway', async ({ page }) => {
  const song = String.raw`\title "Open Strings" \tempo 90 \track "Guitar" \instrument 25 \staff {tabs} 0.6.4 3.6.4 0.5.4 2.5.4 | 0.4.4 2.4.4 0.3.4 2.3.4 | 0.2.4 1.2.4 0.1.2`;
  await addText(page, 'open-strings.atex', song);
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByTestId('note-highway').getByTestId('highway-note').first()).toBeVisible({ timeout: 20_000 });
  await shot(page, 'play-guitar');
});

test('AI assistant', async ({ page }) => {
  await page.goto('/ai-assistant');
  await expect(page.getByTestId('ai-set-up')).toBeVisible();
  await shot(page, 'ai-assistant');
});

test('FAQ', async ({ page }) => {
  await page.goto('/faq');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot(page, 'faq');
});

test.describe('first start', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('the assistant', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/onboarding$/);
    await expect(page.getByTestId('onboarding').getByTestId('onboarding-progress')).toBeVisible();
    await shot(page, 'onboarding');
  });
});

test('Taktilo in the corner with his bubble', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/library');
  await page.getByTestId('taktilo-button').click();
  const corner = page.getByTestId('taktilo-corner');
  await expect(page.getByTestId('taktilo-bubble')).toBeVisible();
  await shot(corner, 'taktilo');
});

/** Templates, the band, its song with the mixer, loops and the beat maker: one song, as a user would make it. */
test('studio', async ({ page }) => {
  await page.goto('/templates');
  await expect(page.getByTestId('template-rock')).toBeVisible();
  await shot(page, 'templates');

  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-add').click();
  await page.getByTestId('studio-band').click();
  await page.getByTestId('band-play').click();
  await expect(page.getByTestId('band-play')).toContainText('Stop');
  await page.getByTestId('band-play').click();
  await shot(page, 'session-players');

  await page.getByRole('link', { name: 'Back to the song' }).click();
  await page.getByTestId('studio-loops').click();
  await page.getByTestId('loops-guitar').getByTestId('loop-add').click();
  await expect(page.getByTestId('loops-guitar').getByTestId('loop-add')).toBeEnabled();
  await page.getByTestId('toast').getByRole('button').click();
  await expect(page.getByTestId('toast')).toHaveCount(0);
  await shot(page, 'loops');

  await page.getByRole('link', { name: 'Back to the song' }).click();
  for (const kind of ['verse', 'chorus']) {
    await page.getByTestId('studio-part-kind').selectOption(kind);
    await page.getByTestId('studio-part-add').click();
  }
  await page.getByTestId('studio-title').fill('Evening Light');
  await page.getByTestId('studio-title').press('Enter');
  await expect(page.getByTestId('studio-track')).toHaveCount(4);
  await page.getByTestId('studio-start').click();
  await shot(page, 'studio');

  await page.getByTestId('studio-mixer').click();
  await expect(page.getByTestId('mixer-strip')).toHaveCount(4);
  await shot(page, 'mixer');

  await page.goto('/beat-maker');
  await page.getByTestId('beat-begin-rock').click();
  await expect(page.getByTestId('beat-row')).toHaveCount(5);
  await shot(page, 'beat-maker');
});

test('sound editor', async ({ page }) => {
  // a melody of plucked strings, louder and softer
  const notes = [220, 277, 330, 440, 330, 277, 247, 330].map((f) => pluckedString(f, SAMPLE_RATE));
  const samples = Float32Array.from({ length: 8 * SAMPLE_RATE }, (_, i) => {
    const n = Math.floor(i / SAMPLE_RATE);
    return notes[n]![i % SAMPLE_RATE]! * (0.4 + 0.15 * (n % 4));
  });
  await page.goto('/sound-editor');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('sound-open').click();
  await (
    await chooser
  ).setFiles({ name: 'Evening melody.wav', mimeType: 'audio/wav', buffer: Buffer.from(writeWav(samples, SAMPLE_RATE)) });
  const wave = page.getByTestId('sound-wave');
  const { x, y, width } = (await wave.boundingBox())!;
  await page.mouse.move(x + width * 0.375, y + 50);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.625, y + 50);
  await page.mouse.up();
  await page.getByTestId('sound-more').click();
  await shot(page, 'sound-editor');
});

test('free instruments', async ({ page }) => {
  await page.goto('/soundfonts/free');
  await expect(page.getByTestId('free-instrument-piano')).toBeVisible();
  await shot(page, 'free-instruments');
});

test('tab editor', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-guitar').click();
  const pick = (string: number, fret: number) => page.getByTestId(`tab-fret-${string}-${fret}`).click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('tab-length-8').click();
  for (const [string, fret] of [
    [0, 0],
    [2, 2],
    [3, 0],
    [4, 0],
    [5, 0],
    [4, 0],
    [3, 0],
    [2, 2],
    [0, 3],
    [2, 0],
    [3, 0],
    [4, 3],
  ] as const) {
    await pick(string, fret);
  }
  await page.getByTestId('tab-length-2').click();
  await page.getByTestId('tab-how-chord').click();
  for (const [string, fret] of [
    [0, 0],
    [1, 2],
    [2, 2],
    [3, 0],
    [4, 0],
    [5, 0],
  ] as const) {
    await pick(string, fret);
  }
  await shot(page, 'tab-editor');
});

test('tab with two voices', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-guitar').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('mode-pro').click();
  const write = async (length: number, ...places: [number, number][]) => {
    await page.getByTestId(`tab-length-${length}`).click();
    for (const [string, fret] of places) {
      await page.getByTestId(`tab-fret-${string}-${fret}`).click();
    }
  };
  await write(4, [5, 0], [4, 1], [4, 3], [4, 1], [4, 0], [4, 1], [3, 2], [3, 0]);
  for (let i = 0; i < 8; i++) {
    await page.getByTestId('tab-back').click();
  }
  await page.getByTestId('tab-voice-1').click();
  await write(2, [1, 3], [2, 2], [0, 3], [1, 2]);
  await shot(page, 'tab-voices');
});

test('note editor', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-piano').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  const keys = async (length: number, ...pitches: number[]) => {
    await page.getByTestId(`tab-length-${length}`).click();
    for (const pitch of pitches) {
      await page.locator(`[data-midi="${pitch}"]`).click();
    }
  };
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('staff-level').selectOption({ label: 'p – Soft' });
  await keys(4, 67);
  await keys(8, 69, 71);
  await keys(4, 72, 71);
  await page.getByTestId('staff-level').selectOption({ label: 'f – Loud' });
  await page.getByTestId('tab-length-8').click();
  await page.getByTestId('tab-triplet').click();
  await keys(8, 72, 71, 69);
  await page.getByTestId('tab-triplet').click();
  await keys(4, 66);
  await keys(2, 67);
  await page.getByTestId('tab-how-chord').click();
  await keys(1, 60, 64, 67, 72);
  await page.getByTestId('tab-how-melody').click();
  await page.getByTestId('staff-hand-left').click();
  await page.getByTestId('tab-back').click();
  await page.getByTestId('tab-back').click();
  await keys(2, 55, 54, 52, 50);
  await keys(1, 43);
  await shot(page, 'note-editor');
});

test('words under notes', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-violin').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  for (const key of ['g', 'g', 'a', 'b', 'b', 'a', 'g', 'a']) {
    await page.keyboard.press(key);
  }
  await page.getByTestId('staff-write-words').click();
  await page.getByTestId('staff-words').fill('Eve-ning light is\nfall-ing on the hill\n\nMorn-ing birds are\nsing-ing in the trees');
  await expect(page.getByTestId('tab-sheet')).toContainText('sing-');
  await shot(page, 'note-words');
});

test('notes as text', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-text').click();
  const text = page.getByTestId('text-area');
  await expect(text).not.toHaveValue('', { timeout: 20_000 });
  const tune =
    "title: Ode to Joy\ntempo: 110\ntime: 4/4\nkey: C\n\n// the tune\ne'4 e' f' g' | g' f' e' d' |\nc' c' d' e' | e'4. d'8 d'2 |\ne'4 e' f' g' | g' f' e' d' |\n";
  await text.fill(tune);
  await expect(page.getByTestId('tab-play')).toBeEnabled();
  await page.waitForTimeout(1500);
  await text.fill(tune.replace(/g' f' e' d' \|\n$/, "g' h' e' d' |\n"));
  await expect(page.getByTestId('text-problems')).toContainText('Line 9');
  await shot(page, 'note-text');
});

test('live coding', async ({ page }) => {
  await page.goto('/live-coding');
  await page.getByTestId('live-example-dance').click();
  await page.getByTestId('live-play').click();
  await expect(page.getByTestId('live-bar')).toBeVisible({ timeout: 20_000 });
  await shot(page, 'live-coding');
});

test('scripts', async ({ page }) => {
  await page.goto('/scripting');
  await page.getByTestId('script-example-arpeggio').click();
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-undo')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('script-example-human').click();
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-output')).toContainText('32 notes', { timeout: 20_000 });
  await shot(page, 'scripting');
});

test('tune and chords', async ({ page }) => {
  await page.goto('/songwriting');
  await page
    .getByTestId('songwriting-words')
    .fill('Rain falls on the town tonight\nand I walk home alone\n\nSing with me until the light\nsing until the morning');
  await page.getByTestId('songwriting-tune').click();
  await expect(page.getByTestId('songwriting-found')).toBeVisible();
  await shot(page, 'songwriting');
});

test('a song made easier', async ({ page }) => {
  await page.goto('/scripting');
  await page.getByTestId('script-code').fill(`const t = tw.addTrack('Piano', 'piano')
t.add(...[68, 70, 72, 73, 75, 73, 72, 70].map((note, i) => ({ start: i / 4, length: 0.25, note })), { start: 2, length: 2, note: 68 })
tw.run('chord.write', { chords: [{ tick: 0, chord: 'Abmaj7' }] })
tw.run('project.rename', { title: 'Evening song' })`);
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-undo')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'To the studio' }).click();
  await page.getByTestId('studio-simpler').click();
  await page.getByTestId('simpler-make').click();
  await expect(page.getByTestId('simpler-done')).toBeVisible();
  await shot(page, 'simpler-song');
});

test('split a song', async ({ page }) => {
  await page.goto('/stem-split');
  await expect(page.getByTestId('stem-split-model')).toBeVisible();
  await shot(page, 'stem-split');
});

test('notes from a recording', async ({ page }) => {
  await page.goto('/transcribe');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('transcribe-file').click();
  await (await chooser).setFiles({ name: 'My riff.wav', mimeType: 'audio/wav', buffer: riffWav() });
  await page.getByTestId('transcribe-make').click();
  await expect(page.getByTestId('transcribe-done')).toBeVisible({ timeout: 60_000 });
  await shot(page, 'transcribe');
});

test('music ideas', async ({ page }) => {
  await page.goto('/scripting/ideas');
  await page.getByTestId('idea-make').click();
  await expect(page.getByTestId('idea-keep')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('idea-melody').click();
  await page.getByTestId('idea-make').click();
  await expect(page.getByTestId('idea-keep')).toBeVisible({ timeout: 20_000 });
  await shot(page, 'music-ideas');
});

test('drum notes', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-drums').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  const line = async (length: number, times: number, ...pads: string[]) => {
    await page.getByTestId(`tab-length-${length}`).click();
    for (let i = 0; i < times; i++) {
      await page.getByTestId(`staff-pad-${pads[i % pads.length]}`).click();
    }
  };
  await line(8, 8, 'hat');
  await line(4, 4, 'crash', 'highTom', 'midTom', 'lowTom');
  await page.getByTestId('tab-length-1').click();
  for (let i = 0; i < 12; i++) {
    await page.getByTestId('tab-back').click();
  }
  await line(4, 5, 'kick', 'snare');
  await shot(page, 'drum-notes');
});
