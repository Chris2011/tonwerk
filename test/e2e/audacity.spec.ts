import { expect, test, type Page } from '@playwright/test';
import { aup, sequence, type Xml } from '../fixtures/audacity';
import { SAMPLE_RATE } from '../fixtures/signals';

const tone = Float32Array.from({ length: 2 * SAMPLE_RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 220 * i) / SAMPLE_RATE));
const track = (name: string, id: number): Xml => [
  'wavetrack',
  { name, linked: 0, mute: false, solo: false, rate: { double: SAMPLE_RATE }, gain: { double: 1 }, pan: { double: 0 } },
  [['waveclip', { offset: { double: 1 } }, [sequence([{ start: 0, id }], tone.length)]]],
];
const file = (name: string, tracks: Xml[]) => ({
  name,
  mimeType: 'application/octet-stream',
  buffer: aup(
    ['project', { version: '1.3.0' }, tracks],
    [1, 2].map((id) => ({ id, samples: tone })),
  ),
});
async function choose(page: Page, button: string, chosen: ReturnType<typeof file>) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId(button).click();
  await (await chooser).setFiles(chosen);
}

test('an Audacity project of several tracks opens in the studio, and what is left out is said', async ({ page }) => {
  await page.goto('/studio');
  await page.getByTestId('studio-open-audacity').click();
  await choose(page, 'audacity-choose', file('Band.aup3', [track('Voice', 1), track('Bass', 2), ['notetrack']]));
  await expect(page.getByTestId('audacity-left-out')).toContainText('Note tracks');
  await page.getByTestId('audacity-go').click();
  await expect(page).toHaveURL(/\/studio\/song$/);
  await expect(page.getByTestId('studio-clip')).toHaveCount(2);
  await expect(page.getByTestId('studio-tracks')).toContainText('Bass');
});

test('a project of one track, chosen in the sound editor, opens there', async ({ page }) => {
  await page.goto('/sound-editor');
  await choose(page, 'sound-open', file('Memo.aup4', [track('Voice', 1)]));
  await expect(page.getByTestId('sound-name')).toHaveText('Memo');
  await expect(page).toHaveURL(/\/sound-editor$/);
  await expect(page.getByTestId('sound-times')).toContainText('0:03.0 long');

  await choose(page, 'sound-open', { ...file('Old.aup3', []), buffer: Buffer.from('no project') });
  await expect(page.getByRole('alert')).toContainText('not a project of Audacity');
});
