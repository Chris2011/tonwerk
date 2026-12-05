import { expect, test } from '@playwright/test';
import type * as ServiceRegistry from '../../src/plugin-host/serviceRegistry';

test('onsets are found in the real worklet, on the audio clock', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await page.locator('body').click(); // a user gesture, so audio may start
  // three plucks (a sawtooth that dies away) at known audio-clock times, and the onsets found
  const found = await page.evaluate(async () => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { getService } = (await load('/src/plugin-host/serviceRegistry.ts')) as typeof ServiceRegistry;
    const { engine } = getService('audio');
    const analysis = getService('analysis');
    await engine.resume();
    const ctx = engine.context;
    const mix = ctx.createGain();
    const times: number[] = [];
    const sub = await analysis.onsets.listen(mix, (onset) => times.push(onset.time));
    // the worklet may take a moment to start under load
    const first = ctx.currentTime + 1;
    const plucks = [0, 0.4, 0.8].map((offset) => first + offset);
    plucks.forEach((at, k) => {
      const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: [110, 147, 196][k]! });
      const env = new GainNode(ctx, { gain: 0 });
      env.gain.setValueAtTime(0.2, at);
      env.gain.setTargetAtTime(0, at + 0.01, 0.15);
      osc.connect(env).connect(mix);
      osc.start(at);
      osc.stop(at + 0.38);
    });
    // until the audio clock is past the last pluck: under load it runs behind the page's timers
    while (ctx.currentTime < plucks.at(-1)! + 0.3) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    sub.dispose();
    mix.disconnect();
    return { plucks, times };
  });
  // each pluck found within two hops (about 10 ms): the hop grid, and an attack unlike the fixtures; a dropout of a
  // machine under load may click in between, so more onsets are no failure
  for (const at of found.plucks) {
    expect(
      found.times.some((time) => Math.abs(time - at) < 0.011),
      `an onset near ${at} in ${found.times.join(', ')}`,
    ).toBe(true);
  }
});
