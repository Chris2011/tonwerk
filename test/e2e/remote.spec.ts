import { expect, test } from '@playwright/test';

// The remote API's bridge lives in the dev server: a REST request reaches the open tab, which runs the command.

test('a REST request runs a command in the open tab; refusals and errors come back as status codes', async ({ page, request }) => {
  await page.goto('/metronome-ui');
  await expect(page.getByTestId('metronome-bpm')).toBeVisible();
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();

  const commands = (await (await request.get('/api/commands')).json()).value as { id: string }[];
  expect(commands.map((c) => c.id)).toContain('metronome-ui.setTempo');

  expect((await request.post('/api/commands/metronome-ui.setTempo', { data: { bpm: 137 } })).status()).toBe(200);
  await expect(page.getByTestId('metronome-bpm')).toHaveText('137');

  const tooFast = await request.post('/api/commands/metronome-ui.setTempo', { data: { bpm: 999 } });
  expect(tooFast.status()).toBe(400);
  expect((await tooFast.json()).error.code).toBe('metronome-ui.tempo');
  expect((await request.post('/api/commands/nope.nope')).status()).toBe(404);
  // another page in the browser may not use it
  expect((await request.get('/api/health', { headers: { Origin: 'https://evil.example' } })).status()).toBe(403);
});
