// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { EVENTS, LIST, TAB_PATH, type BridgeRequest } from '@/plugins/builtin/remote-api/protocol';
import { serveTonwerk } from '@/plugins/builtin/remote-api/server/standalone';

/** The package `tonwerk-bridge`: app, API and tab on one address. */
let server: Server;
let url = '';
const folder = mkdtempSync(join(tmpdir(), 'tonwerk-bridge-'));
beforeAll(async () => {
  mkdirSync(join(folder, 'app/assets'), { recursive: true });
  writeFileSync(join(folder, 'app/index.html'), '<title>app</title>');
  writeFileSync(join(folder, 'app/assets/a-1.js'), '1');
  writeFileSync(join(folder, 'secret.txt'), 'secret');
  server = await serveTonwerk({ app: join(folder, 'app'), docs: folder, version: '1.2.3', port: 0 });
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
  rmSync(folder, { recursive: true });
});

/** As it is sent: `fetch` tidies paths and keeps some headers for itself. */
const raw = (path: string, headers: Record<string, string> = {}, method = 'GET', body = '') =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    request(url, { path, method, headers }, (res) => {
      let text = '';
      res.on('data', (chunk: Buffer) => (text += chunk.toString()));
      res.on('end', () => resolve({ status: res.statusCode!, text }));
    })
      .on('error', reject)
      .end(body);
  });
const SAME = { 'Sec-Fetch-Site': 'same-origin' };

/** A tab: gets the events, answers requests with `value`. */
function openTab(value: unknown) {
  const got: { event: string; data: unknown }[] = [];
  let buffer = '';
  const call = request(url, { path: TAB_PATH, headers: SAME }, (res) => {
    res.on('data', (chunk: Buffer) => {
      buffer += chunk.toString();
      for (let end = buffer.indexOf('\n\n'); end >= 0; end = buffer.indexOf('\n\n')) {
        const [, event, data] = /^event: (.*)\ndata: (.*)$/.exec(buffer.slice(0, end))!;
        buffer = buffer.slice(end + 2);
        got.push({ event: event!, data: JSON.parse(data!) });
        if (event === EVENTS.request) {
          const { id } = JSON.parse(data!) as BridgeRequest;
          void raw(TAB_PATH, SAME, 'POST', JSON.stringify({ event: EVENTS.response, data: { id, ok: true, value } }));
        }
      }
    });
  });
  call.on('error', () => {}).end();
  return { got, close: () => call.destroy() };
}
const health = async () => JSON.parse((await raw('/api/health')).text).tab as boolean;

it('serves the app, its pages, and nothing beside it', async () => {
  const response = await fetch(`${url}/library/42?x=1`);
  expect(await response.text()).toBe('<title>app</title>');
  expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
  expect((await fetch(`${url}/assets/a-1.js`)).headers.get('content-type')).toContain('javascript');
  for (const path of ['/assets/none.js', '/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '//secret.txt', '/%']) {
    expect((await raw(path)).text, path).not.toContain('secret\n');
    expect((await raw(path)).text, path).not.toBe('secret');
  }
  expect((await raw('/', {}, 'POST')).status).toBe(404);
});

it('hands requests to the newest tab, and knows when it is gone', async () => {
  expect((await raw('/api/project')).status).toBe(503);
  const first = openTab('first');
  await expect.poll(health).toBe(true);
  const second = openTab('Ü'.repeat(200_000));
  await expect.poll(() => first.got.at(-1)).toEqual({ event: EVENTS.active, data: { active: false } });
  first.close();

  expect(JSON.parse((await raw('/api/project', { 'User-Agent': 'robot/1' })).text).value).toBe('Ü'.repeat(200_000));
  expect(second.got.at(-1)).toMatchObject({ event: EVENTS.request, data: { command: 'project.get', caller: 'robot/1' } });
  await raw('/mcp', {}, 'POST', JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }));
  expect(second.got.at(-1)).toMatchObject({ data: { command: LIST } });

  second.close();
  await expect.poll(health).toBe(false);
});

it('lets in nobody but Tonwerk itself as the tab, and no other page at all', async () => {
  for (const headers of [
    {},
    { 'Sec-Fetch-Site': 'cross-site' },
    { ...SAME, Origin: 'https://evil.example' },
    { ...SAME, Host: 'evil.example' },
  ]) {
    expect((await raw(TAB_PATH, headers as Record<string, string>)).status).toBe(403);
  }
  expect((await raw('/api/health', { Origin: 'https://evil.example' })).status).toBe(403);
  expect((await raw(TAB_PATH, SAME, 'POST', 'no')).status).toBe(400);
  expect(await health()).toBe(false);
});
