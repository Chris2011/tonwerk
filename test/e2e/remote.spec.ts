import { expect, test } from '@playwright/test';

// The remote API's bridge lives in the dev server: a REST request reaches the open tab, which runs the command.
// One tab at a time receives the requests, so these tests run one after another.
test.describe.configure({ mode: 'serial' });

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
  // a command that is not offered over the API
  const add = await request.post('/api/commands/library.add');
  expect(add.status()).toBe(400);
  expect((await add.json()).error.code).toBe('remote.notOffered');
});

test('the API describes itself (OpenAPI, Swagger UI) and the panel shows what programs did', async ({ page, request }) => {
  await page.goto('/remote-api');
  await expect(page.getByTestId('remote-receiving')).toBeVisible();
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();

  const spec = await (await request.get('/api/openapi.json')).json();
  expect(spec.openapi).toBe('3.1.0');
  expect(spec.paths['/commands/metronome-ui.setTempo'].post.requestBody.content['application/json'].schema.properties.bpm).toBeTruthy();
  expect(spec.paths['/commands/library.add']).toBeUndefined();

  const docs = await request.get('/api/docs');
  expect(docs.status()).toBe(200);
  expect(await docs.text()).toContain('SwaggerUIBundle');
  expect((await request.get('/api/docs/swagger-ui-bundle.js')).status()).toBe(200);
  // only Swagger UI's own files are served
  expect((await request.get('/api/docs/package.json')).status()).toBe(404);

  await expect(page.getByTestId('remote-activity')).toContainText('GET /api/commands');
  await request.post('/api/commands/metronome-ui.setTempo', { data: { bpm: 90 } });
  await expect(page.getByTestId('remote-activity')).toContainText('metronome-ui.setTempo');
});
