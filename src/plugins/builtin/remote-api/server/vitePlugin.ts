import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import type { Plugin, WebSocketClient } from 'vite';
import { EVENTS } from '../protocol';
import { createBridge } from './bridge';

/** The remote API in the dev server (`apply: 'serve'`): the tab is reached over Vite's own WebSocket. */
export function remoteBridge(): Plugin {
  return {
    name: 'tonwerk-remote-bridge',
    apply: 'serve',
    configureServer(server) {
      const bridge = createBridge({
        version: JSON.parse(readFileSync(new URL('../../../../../package.json', import.meta.url), 'utf8')).version,
        docs: dirname(createRequire(import.meta.url).resolve('swagger-ui-dist/package.json')),
      });
      const watched = new WeakSet<WebSocketClient>();
      server.ws.on(EVENTS.hello, (_data, client) => {
        bridge.hello(client);
        if (!watched.has(client)) {
          watched.add(client);
          client.socket.once('close', () => bridge.gone(client));
        }
      });
      for (const event of [EVENTS.response, EVENTS.asking]) {
        server.ws.on(event, (data) => bridge.receive(event, data));
      }
      server.middlewares.use('/api', bridge.api);
      server.middlewares.use('/mcp', bridge.mcp);
    },
  };
}
