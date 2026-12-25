import { expect, test, type Page } from '@playwright/test';
import { fakeSinger } from '../fixtures/singer';
import { boxOf } from './mouse';

declare global {
  interface Window {
    singer: { sing(midi: number, cents?: number): void; quiet(): void };
  }
}

// the generated voice is the microphone: each instrument a pitch
test.beforeEach(({ page }) => page.addInitScript(fakeSinger));

const sing = (page: Page, midi: number) => page.evaluate((m) => window.singer.sing(m), midi);

async function record(page: Page, midi: number, ms: number): Promise<void> {
  // an empty song has no way back to its start: it is there
  if (await page.getByTestId('studio-start').isVisible()) {
    await page.getByTestId('studio-start').click();
  }
  await page.getByTestId('studio-record').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Recording');
  await sing(page, midi);
  await page.waitForTimeout(ms);
  await page.getByTestId('studio-stop').click();
  await expect(page.getByTestId('studio-state')).toHaveText('Ready');
}

test('acceptance: four recorded tracks, a guitar from three takes, a sidechain, −14 LUFS – and all of it undone', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/studio');
  await page.getByTestId('studio-new').click();
  await page.getByTestId('studio-settings-ask').click();
  await page.getByTestId('studio-count-in').uncheck();
  const tracks = page.getByTestId('studio-track');

  for (const [n, midi] of [36, 43, 60].entries()) {
    await record(page, midi, 2500);
    await expect(tracks).toHaveCount(n + 1);
  }

  // the guitar over a loop, by Shift + drag on the ruler: a take a pass
  const ruler = await boxOf(page.getByTestId('studio-ruler'));
  await page.keyboard.down('Shift');
  await page.mouse.move(ruler.x + 1, ruler.y + ruler.height / 2);
  await page.mouse.down();
  await page.mouse.move(ruler.x + 80, ruler.y + ruler.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(page.getByTestId('studio-loop-range')).toBeVisible();
  // two bars are four seconds
  await record(page, 52, 13_000);
  await expect(tracks).toHaveCount(4);

  // a third of it from each take: the last one plays, the others are swiped in
  await page.getByTestId('studio-takes').click();
  const takes = page.getByTestId('take');
  // the page is back at its top before the mouse goes to a place on it
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await expect.poll(() => takes.count()).toBeGreaterThanOrEqual(3);
  for (const [n, from, to] of [
    [0, 0.02, 0.33],
    [1, 0.33, 0.66],
  ] as const) {
    const lane = await boxOf(takes.nth(n).getByTestId('take-lane'));
    await page.mouse.move(lane.x + lane.width * from, lane.y + lane.height / 2);
    await page.mouse.down();
    await page.mouse.move(lane.x + lane.width * to, lane.y + lane.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(takes.nth(n).getByTestId('take-in-parts')).toBeVisible();
  }
  await expect(page.getByTestId('take-in-parts')).toHaveCount(3);
  await page.getByRole('link', { name: 'Back to the song' }).click();

  // the guitar gets quieter while the first track plays
  await page.getByTestId('studio-mixer').click();
  const guitar = page.getByTestId('mixer-strip').nth(3);
  await guitar.getByTestId('mixer-insert-add').selectOption({ label: 'Ducking' });
  const key = guitar.getByTestId('mixer-insert-key').getByRole('combobox');
  await key.selectOption({ index: 1 });
  await expect(key).not.toHaveValue('');
  await page.getByRole('link', { name: 'Back to the song' }).click();

  await page.getByTestId('studio-mastering').click();
  await page.getByTestId('mastering-apply').click();
  await expect(page.getByTestId('mastering-now')).toContainText('LUFS', { timeout: 60_000 });
  await page.getByRole('link', { name: 'Song' }).click();

  await page.getByTestId('studio-export').click();
  await expect(page.getByTestId('export-target-off')).toBeVisible();
  await page.getByTestId('export-target--14').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('export-start').click();
  await download;
  await expect(page.getByTestId('export-loudness')).toContainText(/−1(3\.9|4\.[01]) LUFS/);
  await page.getByRole('link', { name: 'Back to the song' }).click();

  // the mastering, the sidechain, the effect, two swipes, four recordings
  for (let step = 0; step < 9; step++) {
    await page.getByTestId('studio-undo').click();
  }
  await expect(tracks).toHaveCount(0);
});

test('acceptance: a beat with a guitar recording, a jam with its parts recorded into the song – and taken out in one step', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.getByTestId('tile-beat-maker.open').click();
  await page.getByTestId('beat-begin-rock').click();
  await page.getByTestId('mode-pro').click();
  await page.getByTestId('beat-through').click();
  await expect(page.getByTestId('beat-part')).toHaveCount(2);
  await page.getByTestId('mode-simple').click();
  await page.getByRole('link', { name: 'Back to the song' }).click();
  const tracks = page.getByTestId('studio-track');
  const clips = page.getByTestId('studio-notes');
  await expect(clips).toHaveCount(16);

  // the guitar over the beat
  await page.getByTestId('studio-count-in').uncheck();
  await record(page, 52, 2500);
  await expect(tracks).toHaveCount(2);

  // the second part, then the first: each a part after the end of the song
  await page.getByTestId('studio-jam').click();
  const scenes = page.getByTestId('clip-launcher-scene');
  await expect(scenes).toHaveCount(2);
  await page.getByTestId('clip-launcher-record').click();
  await scenes.nth(1).click();
  await expect(scenes.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await scenes.nth(0).click();
  await expect(scenes.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('clip-launcher-keep').click();
  await expect(page.getByText('The jam is in the song from bar 17 on.')).toBeVisible();
  await expect(scenes).toHaveCount(4);
  await expect(scenes.nth(2)).toContainText('bars 17–');

  await page.getByRole('link', { name: 'Back to the song' }).click();
  await expect(clips).toHaveCount(18);
  await expect(tracks).toHaveCount(2);
  await page.getByTestId('studio-undo').click();
  await expect(clips).toHaveCount(16);
  await expect(tracks).toHaveCount(2);
});
