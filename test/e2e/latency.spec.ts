import { expect, test } from '@playwright/test';
import type * as ServiceRegistry from '../../src/plugin-host/serviceRegistry';

// Chrome's fake microphone plays a beep, never our clicks; the loopback test below brings its own "microphone".
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
});

test('the measurement finds a known delay end to end (worklet, audio clock, click detection)', async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/settings');
  await page.getByTestId('latency-setting').click(); // a user gesture, so audio may start
  const ms = await page.evaluate(async () => {
    // A loopback instead of speaker and microphone: the master output, delayed by 80 ms, is the "microphone".
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { getService } = (await load('/src/plugin-host/serviceRegistry.ts')) as typeof ServiceRegistry;
    const { engine } = getService('audio');
    const service = getService('input');
    const ctx = engine.context;
    const delay = new DelayNode(ctx, { delayTime: 0.08, maxDelayTime: 1 });
    engine.master.connect(delay);
    service.input.acquire = async () => ({ source: delay, deviceId: 'loopback', channels: 1, dispose: () => undefined });
    return service.latency.measure();
  });
  // 80 ms plus at most one render quantum (128 samples ≈ 2.7 ms) of the delay line.
  expect(ms).toBeGreaterThanOrEqual(79);
  expect(ms).toBeLessThanOrEqual(84);
  await expect(page.getByTestId('latency-value')).toHaveText(`${ms} ms`);
});

test.describe('with a microphone that hears no clicks', () => {
  test('the settings say so instead of storing a wrong value', async ({ page }) => {
    test.setTimeout(30_000);
    await page.goto('/settings');
    await expect(page.getByTestId('latency-value')).toHaveText('Not measured yet');
    await page.getByTestId('latency-measure').click();
    await expect(page.getByTestId('latency-measure')).toHaveText('Listening…');
    await expect(page.getByTestId('toast').filter({ hasText: 'did not hear the clicks' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('latency-value')).toHaveText('Not measured yet');
  });
});
