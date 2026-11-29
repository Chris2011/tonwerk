import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, WebSocketClient } from 'vite';
import { EVENTS, LIST, type BridgeRequest, type BridgeResponse } from '../protocol';
import { checkRequest } from './security';

/** How long a request may wait for the tab, and how big a request body may be. */
const TIMEOUT_MS = 15_000;
const MAX_BODY = 1024 * 1024;
/** Error codes of the app (AppError) as HTTP status. */
const STATUS: Record<string, number> = { 'command.unknown': 404, 'command.disabled': 409 };

/**
 * The bridge of the remote API (MASTERPLAN 7.10): the browser cannot listen on a port, so the dev server takes the
 * requests under `/api` and hands them over its WebSocket to the Tonwerk tab that said hello last ("use this tab");
 * the tab runs the command and answers. Every request passes `checkRequest` first. Dev server only (`apply: 'serve'`).
 *
 *   GET  /api/health          the bridge is up, and whether a tab is connected
 *   GET  /api/commands        the commands of the open app
 *   POST /api/commands/<id>   run a command; the JSON body is its parameters
 */
export function remoteBridge(): Plugin {
  return {
    name: 'tonwerk-remote-bridge',
    apply: 'serve',
    configureServer(server) {
      let tab: WebSocketClient | undefined;
      const waiting = new Map<string, (response: BridgeResponse) => void>();
      server.ws.on(EVENTS.hello, (_data, client) => (tab = client));
      server.ws.on(EVENTS.response, (response: BridgeResponse) => waiting.get(response.id)?.(response));

      /** Hands a request to the tab and waits for its answer. */
      const ask = (command: string, params?: unknown) =>
        new Promise<BridgeResponse | 'no-tab' | 'timeout'>((resolve) => {
          if (!tab) {
            resolve('no-tab');
            return;
          }
          const request: BridgeRequest = { id: randomUUID(), command, params };
          const timer = setTimeout(() => {
            waiting.delete(request.id);
            resolve('timeout');
          }, TIMEOUT_MS);
          waiting.set(request.id, (response) => {
            clearTimeout(timer);
            waiting.delete(request.id);
            resolve(response);
          });
          tab.send(EVENTS.request, request);
        });

      server.middlewares.use('/api', (req, res) => {
        void handle(req, res).catch((error: unknown) => send(res, 500, { error: { code: 'remote.failed', message: String(error) } }));
      });

      async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
        const verdict = checkRequest(
          {
            host: req.headers.host,
            origin: req.headers.origin,
            remoteAddress: req.socket.remoteAddress,
            authorization: req.headers.authorization,
          },
          process.env.TONWERK_REMOTE_TOKEN,
        );
        if (!verdict.ok) {
          send(res, verdict.status, { error: { code: 'remote.refused', message: verdict.reason } });
          return;
        }
        const path = (req.url ?? '/').split('?')[0]!;
        if (req.method === 'GET' && path === '/health') {
          send(res, 200, { ok: true, tab: !!tab });
          return;
        }
        const run = req.method === 'POST' && /^\/commands\/([\w.-]+)$/.exec(path);
        if ((req.method === 'GET' && path === '/commands') || run) {
          const params = run ? await body(req) : undefined;
          if (params === TOO_BIG || params === BAD_JSON) {
            send(res, params === TOO_BIG ? 413 : 400, { error: { code: 'remote.badRequest', message: String(params) } });
            return;
          }
          answer(res, await ask(run ? run[1]! : LIST, params));
          return;
        }
        send(res, 404, { error: { code: 'remote.notFound', message: `No endpoint ${req.method} /api${path}` } });
      }
    },
  };
}

function answer(res: ServerResponse, response: BridgeResponse | 'no-tab' | 'timeout'): void {
  if (response === 'no-tab') {
    send(res, 503, { error: { code: 'remote.noTab', message: 'No Tonwerk tab is open – open the app in a browser.' } });
  } else if (response === 'timeout') {
    send(res, 504, { error: { code: 'remote.timeout', message: 'The Tonwerk tab did not answer in time.' } });
  } else if (response.ok) {
    send(res, 200, { value: response.value ?? null });
  } else {
    send(res, STATUS[response.error.code] ?? 400, { error: response.error });
  }
}

const TOO_BIG = 'Request body too large';
const BAD_JSON = 'Request body is not JSON';
/** The JSON body of a request (empty: no parameters). */
function body(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve) => {
    let text = '';
    req.on('data', (chunk: Buffer) => {
      text += chunk;
      if (text.length > MAX_BODY) {
        resolve(TOO_BIG);
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(text.trim() ? JSON.parse(text) : undefined);
      } catch {
        resolve(BAD_JSON);
      }
    });
  });
}

/** A JSON answer; never cached, never sniffed. */
function send(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}
