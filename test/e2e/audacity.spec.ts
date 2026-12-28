import { expect, test, type Page } from '@playwright/test';
import { au, aup, oldAup, sequence, type Xml } from '../fixtures/audacity';
import { SAMPLE_RATE } from '../fixtures/signals';
import { zip } from '../../src/shared/zip';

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
  await expect(page.getByRole('alert')).toContainText('No Audacity project was found');
});

test('older projects open from a ZIP with their folders; of two one is chosen', async ({ page }) => {
  const xml = (folder: string) => oldAup([{ start: 0, xml: '<simpleblockfile filename="e1.au" len="8000"/>' }], 8000, folder);
  const sound = new Blob([au(tone.subarray(0, 8000))]);
  const packed = await zip([
    { name: 'Take 1.aup', data: new Blob([xml('Take 1_data')]) },
    { name: 'Take 1_data/e00/d00/e1.au', data: sound },
    { name: 'Take 2.aup', data: new Blob([xml('Take 2_data')]) },
    { name: 'Take 2_data/e00/d00/e1.au', data: sound },
  ]);
  await page.goto('/format-audacity');
  const buffer = Buffer.from(await packed.arrayBuffer());
  await choose(page, 'audacity-choose', { name: 'Takes.zip', mimeType: 'application/zip', buffer });
  await page.getByTestId('audacity-which').getByRole('button', { name: 'Take 2.aup' }).click();
  await expect(page).toHaveURL(/\/sound-editor$/);
  await expect(page.getByTestId('sound-name')).toHaveText('Take 2');
  await expect(page.getByTestId('sound-times')).toContainText('0:01.0 long');

  await choose(page, 'sound-open', { name: 'Alone.aup', mimeType: 'text/xml', buffer: Buffer.from(xml('Alone_data')) });
  await expect(page.getByRole('alert')).toContainText('The sound of this project is missing');
});
