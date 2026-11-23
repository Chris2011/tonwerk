import { expect, test, type Page } from '@playwright/test';
import type * as ServiceRegistry from '../../src/plugin-host/serviceRegistry';

/** Recognises a chord played by oscillators through the real chroma worklet. */
async function recognise(page: Page, midis: number[]): Promise<string | null> {
  return page.evaluate(async (notes) => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { getService } = (await load('/src/plugin-host/serviceRegistry.ts')) as typeof ServiceRegistry;
    const { engine } = getService('audio');
    const analysis = getService('analysis');
    const theory = getService('theory');
    await engine.resume();
    const ctx = engine.context;
    const mix = ctx.createGain();
    mix.gain.value = 0.08;
    const oscillators = notes.map((midi) => {
      const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: theory.midiToFrequency(midi) });
      osc.connect(mix);
      osc.start();
      return osc;
    });
    const tracker = analysis.createChordTracker();
    // The first chord the tracker settles on; under load the worklet may take a moment to start.
    const found = await new Promise<string | null>((resolve) => {
      const timeout = setTimeout(() => resolve(null), 8000);
      void analysis.chroma
        .listen(mix, (frame) => {
          const chord = tracker.push(analysis.recognizeChord(frame.chroma));
          if (chord) {
            clearTimeout(timeout);
            resolve(theory.chordName(chord));
          }
        })
        .then((sub) => setTimeout(() => sub.dispose(), 8000));
    });
    oscillators.forEach((o) => o.stop());
    mix.disconnect();
    return found;
  }, midis);
}

test('chords are recognised in the real worklet: E minor, and E major apart from it', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.locator('body').click(); // a user gesture, so audio may start
  expect(await recognise(page, [40, 47, 52, 55, 59, 64])).toBe('Em'); // open E minor
  expect(await recognise(page, [40, 47, 52, 56, 59, 64])).toBe('E'); // open E major: G# instead of G
  expect(await recognise(page, [48, 52, 55, 60, 64])).toBe('C');
});
