import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

// The remote API's bridge lives in the dev server: a REST request reaches the open tab, which runs the command.
// One tab at a time receives the requests, so these tests run one after another.
test.describe.configure({ mode: 'serial' });

/** Every test starts with an empty app: the person lets this program in. */
async function allow(page: Page, request: APIRequestContext) {
  const first = request.get('/api/project');
  await page.getByTestId('remote-once').click();
  expect((await first).status()).toBe(200);
}

test('a new program waits for the answer of the person; no stays no until it is taken back', async ({ page, request }) => {
  await page.goto('/metronome-ui');
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();
  const call = (bpm: number, program = 'robot/1.0') =>
    request.post('/api/commands/metronome-ui.setTempo', { data: { bpm }, headers: { 'User-Agent': program } });

  const refused = call(137);
  await expect(page.getByTestId('remote-ask')).toContainText('robot');
  await page.keyboard.press('Enter'); // typed for something else: no answer
  await expect(page.getByTestId('remote-ask')).toBeVisible();
  await page.keyboard.press('Escape');
  expect((await refused).status()).toBe(403);
  expect((await (await call(137, 'robot/2.0')).json()).error.code).toBe('remote.notApproved');
  await expect(page.getByTestId('metronome-bpm')).not.toHaveText('137');

  await page.goto('/remote-api');
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();
  const allowed = call(138);
  await page.getByTestId('remote-always').click();
  expect((await allowed).status()).toBe(200);
  await page.reload();
  await expect(page.getByTestId('remote-programs')).toContainText('robot');
  await expect(async () => expect((await call(139)).status()).toBe(200)).toPass();

  await page.getByTestId('remote-forget-robot').click();
  await expect(page.getByTestId('remote-programs')).not.toContainText('robot');
  const again = call(140);
  await page.getByTestId('remote-never').click();
  expect((await again).status()).toBe(403);
});

test('a REST request runs a command in the open tab; refusals and errors come back as status codes', async ({ page, request }) => {
  await page.goto('/metronome-ui');
  await expect(page.getByTestId('metronome-bpm')).toBeVisible();
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();
  await allow(page, request);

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
  await allow(page, request);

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
  await allow(page, request);
  const rpc = async (method: string, params?: object) =>
    (await request.post('/mcp', { data: { jsonrpc: '2.0', id: 1, method, params } })).json();

  expect((await rpc('initialize', { protocolVersion: '2025-06-18' })).result.serverInfo.name).toBe('tonwerk');
  const tools = (await rpc('tools/list')).result.tools as { name: string }[];
  expect(tools.map((t) => t.name)).toContain('metronome-ui_setTempo');
  expect(tools.map((t) => t.name)).not.toContain('library_add');

  const done = await rpc('tools/call', { name: 'metronome-ui_setTempo', arguments: { bpm: 77 } });
  expect(done.result.isError).toBeUndefined();
  await expect(page.getByTestId('remote-activity')).toContainText('metronome-ui.setTempo');
  await expect(page.getByTestId('remote-activity')).toContainText('MCP');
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
  await allow(page, request);

  // nothing open yet
  expect((await (await request.get('/api/player')).json()).value).toEqual({ open: false });
  const noSheet = await request.get('/api/screenshot');
  expect(noSheet.status()).toBe(400);
  expect((await noSheet.json()).error.code).toBe('tab-player.notOpen');

  const songs = (await (await request.get('/api/library')).json()).value as { id: string; fileName: string }[];
  const file = await request.get(`/api/library/${songs[0]!.id}/file`);
  expect(file.status()).toBe(200);
  expect(file.headers()['content-disposition']).toContain('riff.gp');
  const { readFileSync } = await import('node:fs');
  expect(Buffer.compare(await file.body(), readFileSync('test/fixtures/guitarpro/riff.gp'))).toBe(0);
  expect((await request.get('/api/library/nope/file')).status()).toBe(400);

  await page.getByTestId('library-list').getByRole('button', { name: 'Play', exact: true }).click();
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

  // a picture of the sheet, shown inline; MCP clients get it as an image
  const shot = await request.get('/api/screenshot');
  expect(shot.status()).toBe(200);
  expect(shot.headers()['content-type']).toBe('image/png');
  expect(shot.headers()['content-disposition']).toMatch(/^inline/);
  const png = await shot.body();
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect(png.readUInt32BE(16)).toBeGreaterThan(300);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(test.info().outputPath('sheet.png'), png);
  const mcp = await request.post('/mcp', {
    data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'tab-player_screenshot', arguments: {} } },
  });
  expect((await mcp.json()).result.content[0]).toMatchObject({ type: 'image', mimeType: 'image/png' });

  const spec = await (await request.get('/api/openapi.json')).json();
  expect(spec.paths['/player'].get).toBeTruthy();
  expect(spec.paths['/screenshot'].get.responses['200'].content['image/png']).toBeTruthy();
  expect(spec.paths['/library/{id}/file'].get.responses['200'].content['application/octet-stream']).toBeTruthy();
});

test('acceptance: an agent builds a song over MCP and exports it; the file opens as that song', async ({ page, request }) => {
  await page.goto('/library');
  await expect(async () => expect((await (await request.get('/api/health')).json()).tab).toBe(true)).toPass();
  await allow(page, request);
  const tool = async (name: string, args: object = {}) => {
    const answer = await request.post('/mcp', {
      data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } },
    });
    const { content, isError } = (await answer.json()).result as { content: { text: string }[]; isError?: boolean };
    return { text: content[0]!.text, isError };
  };

  await tool('project_new', { title: 'Made by an agent' });
  const script = `tw.tempo(96); tw.key('Am')
const chords = tw.chords('Am', 4)
tw.writeChords(chords)
const tune = tw.addTrack('Tune', 'flute')
for (const c of chords) c.notes.forEach((note, i) => tune.add({ start: c.start + i, length: 1, note }))`;
  expect((await tool('scripting_run', { code: script })).isError).toBeUndefined();
  // what is wrong is told in words it can act on
  expect(await tool('session-players_play', { players: ['bassist'] })).toMatchObject({
    isError: true,
    text: expect.stringContaining('drums, bass, keys'),
  });
  expect((await tool('session-players_play', { players: ['drums', 'bass'] })).isError).toBeUndefined();
  const built = JSON.parse((await tool('project_get')).text);
  expect(built.tracks).toHaveLength(3);

  expect((await tool('project_export', { format: 'mp3' })).isError).toBe(true);
  const note = JSON.parse((await tool('project_export', { format: 'guitar-pro' })).text);
  expect(note.name).toMatch(/^Made by an agent\.gp/);
  const file = await request.get(note.download);
  expect(file.status()).toBe(200);
  expect(file.headers()['content-disposition']).toContain('attachment');
  const data = await file.body();
  expect(data).toHaveLength(note.bytes);

  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('library-add').click();
  await (await chooser).setFiles([{ name: note.name, mimeType: '', buffer: data }]);
  await expect(page.getByTestId('library-list').getByRole('listitem')).toHaveCount(1);
  const [song] = JSON.parse((await tool('library_list')).text);
  expect(song.title).toBe('Made by an agent');
  await tool('library_openInStudio', { id: song.id });
  await expect(page.getByTestId('studio-track')).toHaveCount(3);
  const opened = JSON.parse((await tool('project_get')).text);
  expect(opened.tempoMap[0].bpm).toBe(96);
  type Clip = { startTick: number; notes: { tick: number; pitch: number }[] };
  const tune = (project: { tracks: { name: string; clips: Clip[] }[] }) =>
    project.tracks
      .find((t) => t.name === 'Tune')!
      .clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.pitch]))
      .sort((a, b) => a[0]! - b[0]!);
  expect(tune(opened)).toEqual(tune(built));
});
