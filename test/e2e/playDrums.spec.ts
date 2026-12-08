import { expect, test } from '@playwright/test';

/** A MIDI file of our own: drums on channel 10, a quarter each – kick, hi-hat, snare, hi-hat. */
function drumSong(): Buffer {
  const vlq = (n: number) => {
    const out = [n & 0x7f];
    while ((n >>= 7)) {
      out.unshift((n & 0x7f) | 0x80);
    }
    return out;
  };
  const events = [36, 42, 38, 42].flatMap((note, i) => [...vlq(i ? 240 : 0), 0x99, note, 100, ...vlq(240), 0x89, note, 0]);
  const track = [...events, 0, 0xff, 0x2f, 0];
  const length = [24, 16, 8, 0].map((shift) => (track.length >>> shift) & 0xff);
  return Buffer.from([...Buffer.from('MThd'), 0, 0, 0, 6, 0, 0, 0, 1, 0x01, 0xe0, ...Buffer.from('MTrk'), ...length, ...track]);
}

test('play along on drum pads: drum lanes, the kick struck with the space bar as it reaches the line is a hit', async ({ page }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles({ name: 'drums.mid', mimeType: 'audio/midi', buffer: drumSong() });
  await page.getByTestId('library-list').getByRole('listitem').first().getByRole('button', { name: 'Play along' }).click();
  await expect(page.getByTestId('play-along-view-falling')).toHaveText('Drum lanes');
  const hits = page.getByTestId('drum-lanes').getByTestId('drum-hit');
  await expect(hits).toHaveCount(4);
  await expect(hits.first()).toHaveAttribute('data-drum', 'kick');
  await page.getByTestId('play-along-input').selectOption('play-drums.pads');
  await expect(page.getByTestId('play-along-backing')).toHaveAttribute('data-backing', 'ready');
  // start, and strike the kick (space) when it reaches the hit line
  await page.evaluate(() => {
    (document.querySelector('[data-testid=play-along-start]') as HTMLElement).click();
    const layer = document.querySelector<HTMLElement>('[data-testid=drum-lanes] [style*="translateY"]')!;
    const watch = () => {
      if (parseFloat(layer.style.transform.replace('translateY(', '')) < 0) {
        requestAnimationFrame(watch);
        return;
      }
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    };
    requestAnimationFrame(watch);
  });
  await expect(page.getByTestId('drum-pads')).toBeVisible();
  const result = page.getByTestId('play-along-result');
  await expect(result).toBeVisible({ timeout: 15_000 });
  await expect(result.getByTestId('result-hits')).toHaveText(/^1 /);
});
