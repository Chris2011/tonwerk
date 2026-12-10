import { expect, type Page } from '@playwright/test';

/** Adds a song to the library and opens it in play-along. */
export async function openPlayAlong(page: Page, name: string, content: string | Buffer): Promise<void> {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name, mimeType: '', buffer: Buffer.from(content) });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByTestId('play-along-track')).toBeVisible();
}

/** Plays these notes on the fake MIDI keyboard (`fakeMidiKeyboard`) over and over, until the run has its result. */
export async function playOnMidi(page: Page, notes: readonly number[]): Promise<void> {
  await page.evaluate((list) => {
    const { midiKeyboard } = window as unknown as { midiKeyboard: { play(note: number): void } };
    const timer = setInterval(() => {
      if (document.querySelector('[data-testid=play-along-result]')) {
        clearInterval(timer);
        return;
      }
      list.forEach((note) => midiKeyboard.play(note));
    }, 100);
  }, notes);
}

/** The run ends with every note hit. */
export async function expectAllHit(page: Page, count: number): Promise<void> {
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 20_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(new RegExp(`^${count} `));
  await expect(result.getByTestId('result-missed')).toHaveText('0');
}
