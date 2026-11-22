import { expect, test } from '@playwright/test';
import type * as Pitch from '../../src/analysis/pitch';
import type * as SampleBank from '../../src/plugins/tuner/sampleBank';

/**
 * Every recorded string, decoded by the real browser, measured with Tonwerk's own pitch detection: it must be
 * off its note by the amount in OFFSETS (±1 cent), so after the correction the reference tone is exact.
 * When samples are fetched again, this fails until OFFSETS is measured anew.
 */
test('every string recording matches its correction table within ±1 cent', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/tuner');
  const errors = await page.evaluate(async () => {
    // Loaded from the dev server inside the page (a path in a variable, so TypeScript does not resolve it).
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { OFFSETS, chooseSample, SAMPLE_SETS } = (await load('/src/plugins/tuner/sampleBank.ts')) as typeof SampleBank;
    const { createPitchDetector } = (await load('/src/analysis/pitch.ts')) as typeof Pitch;
    const instrumentOf = Object.fromEntries(Object.entries(SAMPLE_SETS).map(([instrument, set]) => [set, instrument]));
    const ctx = new OfflineAudioContext(1, 1, 48000);
    const found: string[] = [];
    for (const [set, offsets] of Object.entries(OFFSETS)) {
      for (const [midi, offset] of Object.entries(offsets)) {
        const frequency = 440 * 2 ** ((Number(midi) - 69) / 12);
        const choice = chooseSample(instrumentOf[set]!, frequency)!;
        const buffer = await ctx.decodeAudioData(await (await fetch(choice.url)).arrayBuffer());
        const data = buffer.getChannelData(0);
        const detect = createPitchDetector(4096, buffer.sampleRate);
        const pitches: number[] = [];
        for (let at = Math.round(0.15 * buffer.sampleRate); at + 4096 < Math.min(data.length, 1.2 * buffer.sampleRate); at += 1024) {
          const pitch = detect(data.subarray(at, at + 4096));
          if (pitch && pitch.clarity > 0.8) {
            pitches.push(pitch.frequency);
          }
        }
        pitches.sort((a, b) => a - b);
        const measured = 1200 * Math.log2(pitches[pitches.length >> 1]! / frequency);
        if (!(Math.abs(measured - offset) <= 1)) {
          found.push(`${set} ${midi}: measured ${measured.toFixed(1)} cents, table ${offset}`);
        }
      }
    }
    return found;
  });
  expect(errors).toEqual([]);
});
