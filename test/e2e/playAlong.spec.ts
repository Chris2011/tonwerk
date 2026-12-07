import { expect, test } from '@playwright/test';

/** Two piano notes at 80 BPM (a quarter = 750 ms), as alphaTex; our own. */
const SONG = String.raw`\title "Two Notes" \tempo 80 \track "Piano" \instrument 0 \staff {score} C4.4 D4.4 r.2`;

test('play along on the screen keyboard: the notes fall, a note on time is a hit, the run ends with its score', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'two-notes.atex', mimeType: '', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Two Notes');
  await expect(page.getByTestId('falling-note')).toHaveCount(2);

  await page.getByTestId('play-along-input').selectOption('play-keys.screen');
  await page.getByRole('radio', { name: 'Easy' }).click();
  // keys: falling notes, no tab
  await expect(page.getByTestId('play-along-view-tab')).toHaveCount(0);
  await expect(page.getByTestId('play-along-roles')).toContainText('You play');
  await expect(page.getByTestId('play-along-backing')).toHaveAttribute('data-backing', 'ready');
  // start, and press C4 when it reaches the hit line (after the lead-in, once the backing plays)
  await page.evaluate(() => {
    (document.querySelector('[data-testid=play-along-start]') as HTMLElement).click();
    const layer = document.querySelector<HTMLElement>('[data-testid=falling-notes] > div')!;
    const watch = () => {
      if (parseFloat(layer.style.transform.replace('translateY(', '')) < 0) {
        requestAnimationFrame(watch);
        return;
      }
      const key = document.querySelector('[data-testid=play-keys-screen] [data-midi="60"]')!;
      key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      key.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    };
    requestAnimationFrame(watch);
  });
  await expect(page.getByTestId('play-keys-screen')).toBeVisible();
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 10_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^1 /);
  await expect(result.getByTestId('result-missed')).toHaveText('1');
  await expect(page.getByTestId('play-keys-screen')).toHaveCount(0);
  // as it happened: the last note judged; after the run: the timing of the hit and the bar to practise, slower
  await expect(page.getByTestId('play-along-feedback')).toHaveAttribute('data-result', 'missed');
  await expect(result.getByTestId('timing-chart').locator('[data-count="1"]')).toHaveCount(1);
  await result.getByTestId('result-practise').click();
  await expect(result).toHaveCount(0);
  await expect(page.getByTestId('play-along-speed')).toHaveText('Tempo 75 %');
  await expect(page.getByRole('switch', { name: 'Loop' })).toBeChecked();

  // the score of the played track instead of the falling notes, and a slower tempo – kept after a reload
  await page.getByTestId('play-along-view-score').click();
  await page.getByRole('slider', { name: 'Tempo of the run' }).fill('50');
  await expect(page.getByTestId('play-along-speed')).toHaveText('Tempo 50 %');
  await expect(page.getByTestId('falling-notes')).toBeHidden();
  await expect(page.getByTestId('play-along-score').locator('svg').first()).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('play-along-view-score')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('falling-notes')).toBeHidden();
  await expect(page.getByTestId('play-along-speed')).toHaveText('Tempo 50 %');
});

test('loop a bar: it comes round again, each pass gets its result', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'two-notes.atex', mimeType: '', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await page.getByTestId('play-along-input').selectOption('play-keys.screen');
  await expect(page.getByTestId('play-along-backing')).toHaveAttribute('data-backing', 'ready');
  await page.getByRole('switch', { name: 'Loop' }).check();
  await page.getByTestId('play-along-start').click();
  await expect(page.getByTestId('play-along-passes')).toHaveText(/^1 pass done/, { timeout: 10_000 });
  await expect(page.getByTestId('play-along-result').getByTestId('result-missed')).toHaveText('2');
  await expect(page.getByTestId('play-along-stop')).toBeVisible();
  await page.getByTestId('play-along-stop').click();
  await page.getByRole('switch', { name: 'Metronome' }).check();
  await page.reload();
  await expect(page.getByRole('switch', { name: 'Loop' })).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Metronome' })).toBeChecked();
});

test('wait mode: the song waits at each note until it is played', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'two-notes.atex', mimeType: '', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await page.getByTestId('play-along-input').selectOption('play-keys.screen');
  await page.getByRole('switch', { name: 'Wait for each note' }).check();
  await expect(page.getByRole('switch', { name: 'Count-in' })).toBeDisabled();
  await page.getByTestId('play-along-start').click();
  // well past the lead-in and both notes: still waiting, nothing missed
  await page.waitForTimeout(3000);
  await expect(page.getByTestId('play-along-stop')).toBeVisible();
  const press = (midi: number) =>
    page.locator(`[data-testid=play-keys-screen] [data-midi="${midi}"]`).evaluate((key) => {
      key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      key.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    });
  await press(60);
  // the song goes on to D4 (750 ms later) and waits there
  await page.waitForTimeout(1500);
  await press(62);
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 10_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^2 /);
  await expect(result.getByTestId('result-missed')).toHaveText('0');
});

test('levels of the part: level 1 plays one note a bar, kept for the song', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'two-notes.atex', mimeType: '', buffer: Buffer.from(SONG) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  const notes = page.getByTestId('falling-notes').locator('[data-target]');
  await expect(notes).toHaveCount(2);
  await page.getByTestId('play-along-level-1').click();
  await expect(notes).toHaveCount(1);
  await page.reload();
  await expect(page.getByTestId('play-along-level-1')).toHaveAttribute('aria-checked', 'true');
  await expect(notes).toHaveCount(1);
});
