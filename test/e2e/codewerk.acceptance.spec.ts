import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    heard: AnalyserNode[];
  }
}

// listens in front of the loudspeakers
test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    window.heard = [];
    const connect = AudioNode.prototype.connect as (this: AudioNode, ...args: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode) {
        const analyser = new AnalyserNode(this.context, { fftSize: 2048, smoothingTimeConstant: 0 });
        connect.call(this, analyser);
        window.heard.push(analyser);
      }
      return connect.apply(this, args);
    } as typeof AudioNode.prototype.connect;
  }),
);

/** The loudest there is within a bar or so (dB) in the lows, where a bass drum is, and in the highs of a hi-hat. */
const listen = (page: Page) =>
  page.evaluate(async () => {
    const loudest = { low: -200, high: -200 };
    for (const end = performance.now() + 2500; performance.now() < end; await new Promise((r) => setTimeout(r, 20))) {
      for (const analyser of window.heard) {
        const bins = new Float32Array(analyser.frequencyBinCount);
        analyser.getFloatFrequencyData(bins);
        const between = (from: number, to: number) => {
          const hz = analyser.context.sampleRate / analyser.fftSize;
          return Math.max(-200, ...bins.subarray(Math.ceil(from / hz), Math.floor(to / hz)));
        };
        loudest.low = Math.max(loudest.low, between(40, 150));
        loudest.high = Math.max(loudest.high, between(7000, 12_000));
      }
    }
    return loudest;
  });

test('acceptance: a beat is changed in its text while it plays, and is heard without a stop', async ({ page }) => {
  await page.goto('/live-coding');
  const text = page.getByTestId('live-text');
  await text.fill('drums: kick kick kick kick');
  await page.getByTestId('live-play').click();
  const bar = async () => Number((await page.getByTestId('live-bar').textContent())!.replace(/\D/g, ''));
  await expect.poll(bar, { timeout: 20_000 }).toBeGreaterThan(1);
  const kick = await listen(page);
  expect(kick.low).toBeGreaterThan(-60);

  const before = await bar();
  await text.fill('drums: hihat hihat hihat hihat');
  // the change is there within the next bars, and they go on counting
  await expect.poll(async () => (await listen(page)).low, { timeout: 30_000, message: 'the bass drum goes' }).toBeLessThan(kick.low - 30);
  const hihat = await listen(page);
  expect(hihat.high).toBeGreaterThan(kick.high + 10);
  expect(await bar()).toBeGreaterThan(before);
  await expect(page.getByTestId('live-play')).toContainText('Stop');
});
