import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const pick = (page: Page, string: number, fret: number) => page.getByTestId(`tab-fret-${string}-${fret}`).click();
/** By the link, not by loading the page: a song is saved a moment after it changed. */
const toSong = (page: Page) => page.getByRole('link', { name: /to the song/i }).click();
const where = (page: Page) => page.getByTestId('tab-where');

test('a tab written on the fretboard and with the keys, changed again from the studio, saved for other programs', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-guitar').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('tab-play')).toBeDisabled();

  // four quarters fill the bar, the fifth note begins the next one
  for (const fret of [0, 3, 5, 3, 0]) {
    await pick(page, 0, fret);
  }
  await expect(where(page)).toContainText('Bar 2, note 2');
  // a chord: together on one beat
  await page.getByTestId('tab-length-2').click();
  await page.getByTestId('tab-how-chord').click();
  await pick(page, 1, 2);
  await pick(page, 2, 2);
  await expect(page.getByTestId('tab-fret-1-2')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('tab-fret-2-2')).toHaveAttribute('aria-pressed', 'true');

  // the keys: on to the next beat, down a string, fret 12
  await page.getByTestId('tab-next').click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('1');
  await page.keyboard.press('2');
  await expect(page.getByTestId('tab-fret-1-12')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('tab-fret-1-1')).toHaveAttribute('aria-pressed', 'false');

  // plays, and stops
  await page.getByTestId('tab-play').click();
  await expect(page.getByTestId('tab-play')).toContainText('Stop');
  await page.getByTestId('tab-play').click();
  await expect(page.getByTestId('tab-play')).toContainText('Play');

  // in the studio it is a track; its clip opens here again
  await toSong(page);
  await page.getByTestId('studio-notes').click();
  await page.getByTestId('studio-clip-tab').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('tab-fret-0-0')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tab-next').click();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('ArrowDown');
  }
  await page.getByTestId('tab-technique-bend').click();
  await expect(page.getByTestId('tab-technique-bend')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('tab-save').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('tab-save-alphatex').click();
  const tex = await readFile(await (await download).path(), 'utf8');
  expect(tex.replace(/\{dy.*?\}/, '').replace(/\s+/g, ' ')).toMatch(
    /0\.6\.4 3\.6\{be \(bend.*?\)\}\.4 5\.6\.4 3\.6\.4 \| 0\.6\.4 \((2\.5 2\.4|2\.4 2\.5)\)\.2 12\.5\.4/,
  );
});

test('a bass below the melody: a second voice', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-guitar').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  // simple mode has one voice until a tab has two
  await expect(page.getByTestId('tab-voice-1')).toBeHidden();
  for (const fret of [0, 1, 3, 1]) {
    await pick(page, 5, fret);
  }
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tab-back').click();
  // the same time in the other voice: its bar is empty
  await page.getByTestId('tab-voice-1').click();
  await expect(where(page)).toContainText('Bar 1, note 1');
  await page.getByTestId('tab-length-2').click();
  await pick(page, 0, 0);
  await pick(page, 1, 0);
  await expect(where(page)).toContainText('Bar 2, note 1');

  await page.getByTestId('tab-save').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('tab-save-alphatex').click();
  const tex = (await readFile(await (await download).path(), 'utf8')).replace(/\s+/g, ' ');
  expect(tex).toMatch(/\\voice.*0\.1.*\\voice.*0\.6.*0\.5/);

  await page.getByTestId('mode-simple').click();
  await expect(page.getByTestId('tab-voice-0')).toBeVisible();
});

test('notes changed in the piano roll are no tab any more, and can be made one again', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-bass').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await pick(page, 3, 5);
  await expect(where(page)).toContainText('note 2');
  await toSong(page);
  await page.getByTestId('studio-notes').click();
  await expect(page.getByTestId('studio-clip-tab')).toHaveText('Edit tab');
  await page.getByTestId('studio-clip-notes').click();
  await page.getByTestId('piano-roll-up').click();
  await toSong(page);
  await page.getByTestId('studio-notes').click();
  await expect(page.getByTestId('studio-clip-tab')).toHaveText('As sheet music');
  await page.getByTestId('studio-clip-tab').click();
  await expect(where(page)).toContainText('Bar 1, beat 1: C♯3');
  await page.getByTestId('staff-make-tab').click();
  await page.getByTestId('tab-make-bass').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  // the G string at fret 5, one higher
  await expect(page.getByTestId('tab-fret-3-6')).toHaveAttribute('aria-pressed', 'true');
});

test('bars repeated, copied and taken out; another tuning and a capo', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-guitar').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await pick(page, 0, 3);
  await page.getByTestId('tab-repeat').click();
  await expect(where(page)).toContainText('Bar 2, note 1');
  await expect(page.getByTestId('tab-fret-0-3')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tab-copy').click();
  await page.getByTestId('tab-paste').click();
  await expect(where(page)).toContainText('Bar 3, note 1');
  await page.getByTestId('tab-span').selectOption('2');
  await page.getByTestId('tab-remove-bar').click();
  await expect(where(page)).toContainText('Bar 2, note 1');

  await page.getByTestId('tab-tuning').selectOption('guitar-drop-d');
  await expect(where(page)).toContainText('(D)');
  await page.getByTestId('tab-capo').selectOption('2');
  await expect(page.getByTestId('tab-capo')).toHaveValue('2');
  await expect(page.getByTestId('tab-tuning')).toHaveValue('guitar-drop-d');
});

test('notes on a staff: with the piano keys, typed, as a chord, higher, in another key, and undone', async ({ page }) => {
  const key = (midi: number) => page.locator(`[data-midi="${midi}"]`).click();
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-piano').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await key(64);
  await key(67);
  await expect(where(page)).toContainText('Bar 1, beat 3: nothing yet');
  await page.keyboard.press('f');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await expect(where(page)).toContainText('beat 3: F♯4');
  await page.getByTestId('tab-next').click();

  // together: the last beat of the bar, then a half note over the bar line
  await page.getByTestId('tab-how-chord').click();
  await key(60);
  await key(64);
  await page.getByTestId('tab-length-2').click();
  await expect(where(page)).toContainText('beat 4: C4 E4');
  await page.getByTestId('tab-next').click();
  await expect(where(page)).toContainText('Bar 2, beat 2');

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('staff-key').selectOption('7:major');
  await page.getByRole('heading', { level: 1 }).click();
  await page.keyboard.press('f');
  await expect(where(page)).toContainText('Bar 2, beat 2: F♯');
  await page.getByTestId('staff-staccato').click();
  await expect(page.getByTestId('staff-staccato')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('tab-delete').click();
  await expect(where(page)).toContainText('nothing yet');
  await page.getByTestId('tab-undo').click();
  await expect(where(page)).toContainText('beat 2: F♯');
});

test('triplets and loudness on a staff', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-piano').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  const level = page.getByTestId('staff-level');
  await expect(level.locator('option')).toHaveText(['Soft', 'Medium', 'Loud']);
  await level.selectOption({ label: 'Soft' });
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tab-length-8').click();
  await page.keyboard.press('t');
  await page.keyboard.press('c');
  await page.keyboard.press('d');
  await expect(where(page)).toContainText('Bar 1, beat 1: nothing yet');
  await page.keyboard.press('e');
  await expect(where(page)).toContainText('Bar 1, beat 2: nothing yet');
  await page.keyboard.press('ArrowLeft');
  await expect(where(page)).toContainText('beat 1: E');
  await expect(page.getByTestId('tab-triplet').getByRole('switch')).toBeChecked();
  await expect(level.locator('option:checked')).toHaveText('p – Soft');
});

test('a triplet of sixteenths in half a beat', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-piano').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('tab-length-16').click();
  await page.keyboard.press('t');
  for (const key of ['c', 'd', 'e']) {
    await page.keyboard.press(key);
  }
  await page.getByTestId('tab-length-8').click();
  await page.keyboard.press('t');
  await page.keyboard.press('f');
  await expect(where(page)).toContainText('Bar 1, beat 2: nothing yet');

  await page.getByTestId('tab-save').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('tab-save-alphatex').click();
  const tex = (await readFile(await (await download).path(), 'utf8')).replace(/\s+/g, ' ');
  expect(tex.match(/tu \( ?3 2 ?\)/g)).toHaveLength(3);
});

test('a piano has a staff for each hand', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-piano').click();
  const cursor = page.getByTestId('tab-cursor');
  await expect(cursor).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('c');
  await expect(where(page)).toContainText('beat 2: nothing yet');
  await page.keyboard.press('PageDown');
  await page.getByTestId('tab-back').click();
  await expect(where(page)).toContainText('beat 1: nothing yet');
  // the middle line of the bass clef
  await page.waitForTimeout(1000);
  const sheet = page.getByTestId('tab-sheet');
  const [box, before] = [(await cursor.boundingBox())!, (await sheet.boundingBox())!];
  await page.getByTestId('staff-hand-right').click();
  await expect(where(page)).toContainText('beat 1: C5');
  const now = (await sheet.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2 + now.y - before.y);
  await expect(where(page)).toContainText('beat 2: nothing yet');
  await page.getByTestId('tab-back').click();
  await expect(where(page)).toContainText('beat 1: D3');
  // both hands go into the next bar
  await page.getByTestId('tab-repeat').click();
  await expect(where(page)).toContainText('Bar 2, beat 1: D3');
  await page.getByTestId('staff-hand-right').click();
  await expect(where(page)).toContainText('Bar 2, beat 1: C5');
  // and so does the text
  await page.getByTestId('editor-switch').click();
  await page.getByTestId('text-format-abc').click();
  await expect(page.getByTestId('text-area')).toHaveValue(/%%score \{1 2\}\n[^]*V:2 clef=bass\n[^]*V:2\n.*\n.*D,/, { timeout: 20_000 });
});

test('drums on a staff: one on top of the other, by pads, keys and a tap', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-drums').click();
  const cursor = page.getByTestId('tab-cursor');
  await expect(cursor).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('tab-length-8').click();
  await page.getByTestId('staff-pad-hat').click();
  await page.keyboard.press('3');
  await expect(where(page)).toContainText('Bar 1, beat 2: nothing yet');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(where(page)).toContainText('beat 1: Hi-hat');
  await page.getByTestId('tab-length-4').click();
  await page.keyboard.press('1');
  await expect(where(page)).toContainText('Bar 1, beat 2: nothing yet');
  // the middle of the staff: the drum nearest to it
  await page.waitForTimeout(1000);
  const box = (await cursor.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(where(page)).toContainText('Bar 1, beat 3: nothing yet');
  await page.getByTestId('tab-back').click();
  await expect(where(page)).toContainText('beat 2: Middle tom');
  await page.getByTestId('tab-back').click();
  await page.getByTestId('tab-back').click();
  await expect(where(page)).toContainText('beat 1: Kick + Hi-hat');
  await expect(page.getByTestId('staff-pad-kick')).toHaveAttribute('aria-pressed', 'true');
  // together: the same drum again goes
  await page.getByTestId('tab-how-chord').click();
  await page.getByTestId('staff-pad-kick').click();
  await expect(where(page)).toContainText('beat 1: Hi-hat');
});

test('a tap on a line of the staff writes, a tap on the note chooses it', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-violin').click();
  const cursor = page.getByTestId('tab-cursor');
  await expect(cursor).toBeVisible({ timeout: 20_000 });
  // the cursor stands ten above and below the lines; its middle is the middle line, a B
  const tapCursor = async () => {
    const box = (await cursor.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  await tapCursor();
  await expect(where(page)).toContainText('Bar 1, beat 2: nothing yet');
  await page.getByTestId('tab-back').click();
  await expect(where(page)).toContainText('Bar 1, beat 1: B4');
  // drawn anew
  await page.waitForTimeout(1000);
  await tapCursor();
  await expect(where(page)).toContainText('Bar 1, beat 1: B4');
});

test('words: typed in one field, they land under the notes, wait for new ones and are in the text', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-violin').click();
  await expect(page.getByTestId('tab-cursor')).toBeVisible({ timeout: 20_000 });
  await page.keyboard.press('g');
  await page.keyboard.press('a');
  await page.getByTestId('staff-write-words').click();
  const words = page.getByTestId('staff-words');
  await words.fill('Son-ne scheint');
  await expect(page.getByTestId('staff-words-left')).toContainText('scheint');
  await expect(page.getByTestId('tab-sheet')).toContainText('Son-');
  await page.getByRole('heading', { level: 1 }).click();
  await page.keyboard.press('b');
  await expect(page.getByTestId('staff-words-left')).toBeHidden();
  await expect(page.getByTestId('tab-sheet')).toContainText('scheint');
  await page.getByTestId('editor-switch').click();
  await page.getByTestId('text-format-abc').click();
  await expect(page.getByTestId('text-area')).toHaveValue(/w:Son-ne scheint/, { timeout: 20_000 });
  // an empty line: the next verse, on the first note again; the field is open where words are
  await page.getByTestId('editor-switch').click();
  await words.fill('Son-ne scheint\n\nMond geht auf');
  await expect(page.getByTestId('tab-sheet')).toContainText('Mond');
  await page.getByTestId('editor-switch').click();
  await expect(page.getByTestId('text-area')).toHaveValue(/w:Son-ne scheint\r?\nw:Mond geht auf/, { timeout: 20_000 });
});

test('notes as text: in step with the staff, a mistake told at its line', async ({ page }) => {
  await page.goto('/notation-editor');
  await page.getByTestId('tab-begin-text').click();
  const text = page.getByTestId('text-area');
  // Tonwerk's own way of writing comes first
  await expect(text).toHaveValue(/key: C\n\nR \|/, { timeout: 20_000 });
  await text.fill('c4 d h f |\nwords: la');
  await expect(page.getByTestId('text-problems')).toContainText('Line 1: “h”');
  await text.fill('c4 d e f |\nwords: la');
  await expect(page.getByTestId('text-problems')).toBeEmpty();
  await expect(page.getByTestId('tab-play')).toBeEnabled();
  await page.getByTestId('text-format-abc').click();
  await expect(text).toHaveValue(/C D E F \|\]\r?\nw:la/);
  const head = 'T:Text\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n';
  await text.fill(`${head}c d e f | % mine\ng4 |\n`);
  await expect(page.getByTestId('tab-play')).toBeEnabled();

  // a mistake changes nothing, and a tap on it goes to its line
  await text.fill(`${head}c d e f | % mine\nh4 |\n`);
  const problem = page.getByTestId('text-problems').getByRole('button', { name: /line 7.*“h”/i });
  await problem.click();
  await expect(text).toBeFocused();
  await expect(where(page)).toContainText('7');
  await text.fill(`${head}c d e f | % mine\na4 |\n`);
  await expect(problem).toBeHidden();

  // the staff has it, and what is changed there is in the text
  await page.getByTestId('editor-switch').click();
  await expect(where(page)).toContainText('Bar 1, beat 1: C5', { timeout: 20_000 });
  await page.getByTestId('staff-higher').click();
  await page.getByTestId('editor-switch').click();
  await expect(text).toHaveValue(/\^c d e f \| a4 \|\]/);
  await page.getByTestId('tab-undo').click();
  await expect(text).toHaveValue(/c d e f \| % mine/);

  // the same in alphaTex
  await page.getByTestId('text-format-alphatex').click();
  await expect(text).toHaveValue(/C5\.4.* D5 E5 F5 \|/);

  // and in LilyPond, where a mistake is told too
  await page.getByTestId('text-format-lilypond').click();
  await expect(text).toHaveValue(/\\new Staff \{[^]*c''4\S* d'' e'' f'' \|/);
  await text.fill("{ c'4 d' x' f' | }");
  await expect(page.getByTestId('text-problems')).toContainText('“x” is no note');
  // commands are offered while typing, with what they mean
  const hints = page.getByTestId('code-hints').getByRole('option');
  await text.press('ControlOrMeta+End');
  await text.pressSequentially(' \\ti');
  await expect(hints).toHaveText(['\\timetime, like 3/4']);
  await text.press('Tab');
  await expect(text).toHaveValue(/\\time $/);
  await expect(hints.first()).toHaveText('4/4');
  await text.fill("{ c'4 d' e' f' | }");
  await expect(page.getByTestId('text-problems')).toBeEmpty();
  await page.getByTestId('text-format-abc').click();
  await expect(text).toHaveValue(/C D E F \|/);
});
