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

test('an AI client uses the commands as MCP tools; the panel shows how to connect it', async ({ page, request }) => {
  await page.goto('/remote-api');
  await expect(page.getByTestId('remote-mcp')).toContainText('claude mcp add --transport http tonwerk');
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();
  const rpc = async (method: string, params?: object) =>
    (await request.post('/mcp', { data: { jsonrpc: '2.0', id: 1, method, params } })).json();

  expect((await rpc('initialize', { protocolVersion: '2025-06-18' })).result.serverInfo.name).toBe('tonwerk');
  const tools = (await rpc('tools/list')).result.tools as { name: string }[];
  expect(tools.map((t) => t.name)).toContain('metronome-ui_setTempo');
  expect(tools.map((t) => t.name)).not.toContain('library_add');

  const done = await rpc('tools/call', { name: 'metronome-ui_setTempo', arguments: { bpm: 77 } });
  expect(done.result.isError).toBeUndefined();
  await expect(page.getByTestId('remote-activity')).toContainText('metronome-ui.setTempo');
  await expect(page.getByTestId('remote-activity')).toContainText('mcp');
  expect((await rpc('tools/call', { name: 'metronome-ui_setTempo', arguments: { bpm: 999 } })).result.isError).toBe(true);
  // notifications get 202 without a body; other pages in the browser may not use it
  expect((await request.post('/mcp', { data: { jsonrpc: '2.0', method: 'notifications/initialized' } })).status()).toBe(202);
  expect((await request.post('/mcp', { data: {}, headers: { Origin: 'https://evil.example' } })).status()).toBe(403);
});

test('programs read what the player does and download a song file from the library', async ({ page, request }) => {
  await page.goto('/library');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles(['test/fixtures/guitarpro/riff.gp']);
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(1);
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();

  // nothing open yet
  expect((await (await request.get('/api/player')).json()).value).toEqual({ open: false });

  const songs = (await (await request.get('/api/library')).json()).value as { id: string; fileName: string }[];
  const file = await request.get(`/api/library/${songs[0]!.id}/file`);
  expect(file.status()).toBe(200);
  expect(file.headers()['content-disposition']).toContain('riff.gp');
  const { readFileSync } = await import('node:fs');
  expect(Buffer.compare(await file.body(), readFileSync('test/fixtures/guitarpro/riff.gp'))).toBe(0);
  expect((await request.get('/api/library/nope/file')).status()).toBe(400);

  await page.getByTestId('library-list').getByRole('button', { name: 'Play' }).click();
  await expect(page.getByTestId('tab-player-play')).toBeEnabled({ timeout: 15_000 });
  await expect(async () => {
    const state = (await (await request.get('/api/player')).json()).value;
    expect(state).toMatchObject({ open: true, song: { title: 'Fixture Riff' }, ready: true, playing: false, speed: 1 });
    expect(state.position.bar).toBe(1);
    expect(state.tracks.length).toBeGreaterThan(0);
  }).toPass();
  await page.getByTestId('tab-player-play').click();
  await expect(async () => expect((await (await request.get('/api/player')).json()).value.playing).toBe(true)).toPass();
  await page.getByTestId('tab-player-play').click();

  const spec = await (await request.get('/api/openapi.json')).json();
  expect(spec.paths['/player'].get).toBeTruthy();
  expect(spec.paths['/library/{id}/file'].get.responses['200'].content['application/octet-stream']).toBeTruthy();
});
