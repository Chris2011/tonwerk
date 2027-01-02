import { expect, test, type Page } from '@playwright/test';
import type { Project } from '@/project/types';
import { bandMp3, BPM, GUITAR } from '../fixtures/band';

/**
 * The model is no part of the repository: this runs where its four files are, on the maintainer's computer
 * (`STEM_MODEL=<folder>`), and is skipped in CI.
 */
const MODEL = process.env.STEM_MODEL;

const songs = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const opening = indexedDB.open('tonwerk');
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const asked = opening.result.transaction('projects').objectStore('projects').getAll();
          asked.onsuccess = () => {
            opening.result.close();
            resolve(asked.result);
          };
        };
      }),
  );

test('acceptance: an MP3 of a band becomes tracks, and its guitar a tab in the right bars', async ({ page, context }) => {
  test.skip(!MODEL, 'needs the files of the model');
  test.setTimeout(180_000);
  await context.route('https://huggingface.co/**', (route) =>
    route.fulfill({ path: `${MODEL}/${route.request().url().split('/').at(-1)}`, headers: { 'access-control-allow-origin': '*' } }),
  );
  await page.goto('/stem-split');
  const buffer = await bandMp3(page);
  await page.getByTestId('stem-split-fetch').click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('stem-split-file').click();
  await (await chooser).setFiles({ name: 'Band.mp3', mimeType: 'audio/mpeg', buffer });
  await page.getByTestId('stem-split-make').click();
  await page.getByTestId('stem-split-notes-other').click({ timeout: 90_000 });
  await page.getByTestId('transcribe-make').click();
  await expect(page.getByTestId('transcribe-done')).toContainText('notes written', { timeout: 60_000 });

  const saved = async () =>
    (await songs(page)).map((s) => (s as { data: Project }).data).find(({ tracks }) => tracks.some((t) => t.kind === 'instrument'));
  await expect.poll(async () => !!(await saved()), { timeout: 20_000 }).toBe(true);
  const { tracks, tempoMap, ppq } = (await saved())!;
  const sounding = tempoMap.filter(({ tick }) => tick > 0).map(({ bpm }) => bpm);
  expect(sounding.every((bpm) => Math.abs(bpm - BPM) < 3)).toBe(true);
  const track = tracks.find((t) => t.kind === 'instrument')!;
  const clip = track.clips[0]!;
  expect(clip.tab?.instrument).toBe('guitar');

  // how many of the notes played in each kind of bar are in the tab, at their place in it
  const wrote = clip.notes.map((n) => ({ beat: n.tick / ppq, pitch: n.pitch }));
  const found = (kind: number) => {
    const played = GUITAR.filter(([beat]) => Math.floor(beat / 4) % 3 === kind);
    return played.filter(([beat, pitch]) => wrote.some((n) => n.pitch === pitch && Math.abs(n.beat - beat) <= 0.25)).length / played.length;
  };
  const share = [0, 1, 2].map((kind) => Math.round(found(kind) * 100));
  console.log(
    `riff ${share[0]} %, picked ${share[1]} %, strummed ${share[2]} % of the notes; ${wrote.length} written, ${GUITAR.length} played`,
  );
  expect(share[1]).toBeGreaterThan(75);
  await page.getByTestId('transcribe-open').click();
  await expect(page).toHaveURL(/notation|editor/);
});
