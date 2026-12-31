import { expect, test } from '@playwright/test';

test('a script writes a song in one step, and is kept away from everything else', async ({ page }) => {
  await page.goto('/scripting');
  const code = page.getByTestId('script-code');
  const outcome = page.getByTestId('script-outcome');
  await expect(code).toHaveValue(/tw\.pattern/);

  await code.fill(
    "const t = tw.addTrack('Tune', 'flute')\nt.add({ start: 0, note: 'c' }, { start: 1, note: 'e' })\ntw.print('notes', t.notes.length)",
  );
  await code.press('Control+Enter');
  await expect(page.getByTestId('script-output')).toHaveText('notes 2', { timeout: 20_000 });
  await page.getByTestId('script-undo').click();
  await expect(page.getByTestId('script-hear')).toHaveCount(0);

  // mistakes, in the writing and while it runs
  await code.fill('tw.tempo(90)\nlet x = 1 +* 2');
  await page.getByTestId('script-run').click();
  await expect(outcome).toContainText('Line 2', { timeout: 20_000 });
  await code.fill('while (true) {}');
  await page.getByTestId('script-run').click();
  await expect(outcome).toContainText('5 seconds', { timeout: 30_000 });

  await code.fill(`const no = (what) => () => tw.print(what, 'closed')
await fetch('/').then(() => tw.print('net OPEN'), no('net'))
try { indexedDB.open('tonwerk'); tw.print('songs OPEN') } catch { no('songs')() }`);
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-output')).toHaveText('net closed\nsongs closed', { timeout: 20_000 });

  await page.getByTestId('script-example-beat').click();
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-hear')).toContainText('Stop', { timeout: 20_000 });
});

test('music ideas: made up, another one instead, kept, and opened as a script', async ({ page }) => {
  await page.goto('/scripting/ideas');
  await page.getByTestId('idea-make').click();
  await expect(page.getByTestId('idea-keep')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('idea-hear')).toContainText('Stop');
  await page.getByTestId('idea-make').click();
  await expect(page.getByTestId('idea-keep')).toBeVisible({ timeout: 20_000 });

  // the tune goes with the chords, which stay when it is taken back
  await page.getByTestId('idea-melody').click();
  await expect(page.getByTestId('idea-follows')).toBeVisible();
  await page.getByTestId('idea-mood-lively').click();
  await page.getByTestId('idea-make').click();
  await page.getByTestId('idea-back').click({ timeout: 20_000 });
  await expect(page.getByTestId('idea-follows')).toBeVisible();

  await page.getByTestId('mode-pro').click();
  await page.getByTestId('idea-script').click();
  await expect(page.getByTestId('script-code')).toHaveValue(/const mood = "lively"/);
  await page.getByTestId('script-run').click();
  await expect(page.getByTestId('script-undo')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('link', { name: 'To the studio' }).click();
  await expect(page.getByTestId('studio-track')).toHaveCount(2);
});
