import type { json, model, StaveProfile } from '@coderline/alphatab';
import { PRINT_WIDTH, printPage } from '@/plugin-api';

/** alphaTab's own size for paper. */
const SCALE = 0.8;
/** Room at the sides for the bar numbers, which stand half before their bar (px). */
const SIDE = 16;

/**
 * Prints tracks of a song: drawn once more at the width of paper, all of it at once (the sheet on screen draws only what
 * is scrolled to). alphaTab's own `print` needs a pop-up window, which tablets and installed apps refuse.
 */
export async function printSheet(
  score: model.Score,
  tracks: readonly model.Track[],
  { title, artist, staveProfile }: { title: string; artist?: string; staveProfile: keyof typeof StaveProfile },
): Promise<void> {
  const alphaTab = await import('@coderline/alphatab');
  const page = document.createElement('div');
  page.dataset.print = '';
  page.style.width = PRINT_WIDTH;
  const heading = Object.assign(document.createElement('h1'), { textContent: title });
  const by = Object.assign(document.createElement('p'), { textContent: artist ?? '' });
  const sheet = document.createElement('div');
  page.append(heading, by, sheet);
  document.body.append(page);
  const settings: json.SettingsJson = {
    core: { fontDirectory: `${import.meta.env.BASE_URL}font/`, enableLazyLoading: false },
    display: { staveProfile, layoutMode: 'Page', scale: SCALE, padding: [SIDE, 0] },
    notation: {
      elements: new Map([
        ['ScoreTitle', false],
        ['ScoreArtist', false],
      ]),
    },
    player: { playerMode: 'Disabled' },
  };
  const api = new alphaTab.AlphaTabApi(sheet, settings);
  try {
    await new Promise<void>((resolve, reject) => {
      api.postRenderFinished.on(resolve);
      api.error.on(reject);
      api.renderScore(
        score,
        tracks.map((track) => track.index),
      );
    });
    // only the drawing is printed; alphaTab itself is done
    const drawn = sheet.cloneNode(true) as HTMLElement;
    page.remove();
    sheet.replaceWith(drawn);
  } catch (e) {
    page.remove();
    throw e;
  } finally {
    api.destroy();
  }
  printPage(artist ? `${title} - ${artist}` : title, page);
}
