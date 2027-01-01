import { createReadStream, readdirSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { TAB_PATH } from '../protocol';
import { body, createBridge, refused, send, type Tab } from './bridge';

const TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
/** An answer of the tab may hold a whole song file. */
const MAX_ANSWER = 64 * 1024 * 1024;

/**
 * Tonwerk with its remote API, without the dev server (package `tonwerk-bridge`): serves the built app from the folder
 * `app`, and the bridge beside it on the same address, so no other page needs to be let in. The tab listens to an
 * event stream (GET `TAB_PATH`; opening it is its hello) and answers with POST. Only this computer reaches it.
 */
export function serveTonwerk(given: { app: string; docs: string; version: string; port: number }): Promise<Server> {
  const bridge = createBridge(given);
  // known from the start: nothing outside the folder can be asked for
  const files = new Map(
    readdirSync(given.app, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [`/${relative(given.app, file).split(sep).join('/')}`, file]),
  );

  async function fromTab(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (refused(req, res)) {
      return;
    }
    // an <img> of another page sends no Origin, but browsers say where it comes from
    if (req.headers['sec-fetch-site'] !== 'same-origin') {
      send(res, 403, { error: { code: 'remote.refused', message: 'Only Tonwerk itself connects here.' } });
    } else if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
      const tab: Tab = { send: (event, data) => void res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`) };
      res.on('close', () => bridge.gone(tab));
      bridge.hello(tab);
    } else {
      const message = (await body(req, MAX_ANSWER)) as { event?: string; data?: { id: string } } | undefined;
      if (!message?.event || !message.data) {
        send(res, 400, { error: { code: 'remote.badRequest', message: 'No message of a tab' } });
        return;
      }
      bridge.receive(message.event, message.data);
      res.writeHead(204).end();
    }
  }

  function sendApp(path: string, req: IncomingMessage, res: ServerResponse): void {
    // a page inside the app has an address of its own
    const found = files.get(path) ?? (extname(path) ? undefined : files.get('/index.html'));
    if (!found || (req.method !== 'GET' && req.method !== 'HEAD')) {
      send(res, 404, { error: { code: 'remote.notFound', message: `Nothing at ${path}` } });
      return;
    }
    res.writeHead(200, {
      'Content-Type': TYPES[extname(found)] ?? 'application/octet-stream',
      'Content-Length': statSync(found).size,
      // the names of built files change with their content
      'Cache-Control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      // no page may lay itself over the question whether a program is let in
      'X-Frame-Options': 'SAMEORIGIN',
    });
    if (req.method === 'HEAD') {
      res.end();
    } else {
      createReadStream(found)
        .on('error', () => res.destroy())
        .pipe(res);
    }
  }

  const server = createServer((req, res) => {
    const path = new URL(`http://x${req.url ?? '/'}`).pathname;
    if (path === '/api' || path.startsWith('/api/')) {
      req.url = req.url!.slice('/api'.length);
      bridge.api(req, res);
    } else if (path === '/mcp') {
      bridge.mcp(req, res);
    } else if (path === TAB_PATH) {
      fromTab(req, res).catch(() => res.destroy());
    } else {
      sendApp(path, req, res);
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(given.port, '127.0.0.1', () => resolve(server));
  });
}
