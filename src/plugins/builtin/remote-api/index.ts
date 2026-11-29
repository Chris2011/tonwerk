import { useEventListener } from '@vueuse/core';
import { API_VERSION, type Plugin, type Result } from '@/plugin-api';
import de from './i18n/de.json';
import en from './i18n/en.json';
import { EVENTS, LIST, type BridgeRequest, type BridgeResponse } from './protocol';

/** Listeners of the active plugin, removed when it is switched off. */
const stops: (() => void)[] = [];

/**
 * Remote control (MASTERPLAN 7.10): the tab side of the bridge. The dev server takes REST requests under `/api` and
 * hands them to the tab that said hello last – this plugin says hello on start, on focus and when the tab becomes
 * visible, runs each request as a command and sends the result back. Programs and agents thus change Tonwerk only
 * through its commands, with undo. Development only: it needs the dev server's WebSocket (`import.meta.hot`).
 */
export const remoteApiPlugin: Plugin = {
  manifest: {
    id: 'remote-api',
    name: 'remote-api.name',
    description: 'remote-api.description',
    version: '1.0.0',
    apiVersion: API_VERSION,
    builtin: true,
  },
  activate(ctx) {
    ctx.i18n.registerMessages('en', en);
    ctx.i18n.registerMessages('de', de);
    const hot = import.meta.hot;
    if (!hot) {
      return;
    }
    const hello = () => hot.send(EVENTS.hello, {});
    const onRequest = async ({ id, command, params }: BridgeRequest) => {
      const response: BridgeResponse =
        command === LIST ? { id, ok: true, value: ctx.commands.list() } : await run(id, await ctx.commands.execute(command, params));
      hot.send(EVENTS.response, response);
    };
    hot.on(EVENTS.request, onRequest);
    stops.push(
      () => hot.off(EVENTS.request, onRequest),
      useEventListener(window, 'focus', hello),
      useEventListener(document, 'visibilitychange', () => document.visibilityState === 'visible' && hello()),
    );
    hello();
  },
  deactivate() {
    stops.splice(0).forEach((stop) => stop());
  },
};

/** A command's result as an answer; values that are no JSON (functions, cycles) become an error, not a crash. */
function run(id: string, result: Result<unknown>): BridgeResponse {
  if (!result.ok) {
    return { id, ok: false, error: { code: result.error.code, message: result.error.message, params: result.error.params } };
  }
  try {
    return { id, ok: true, value: JSON.parse(JSON.stringify(result.value ?? null)) };
  } catch {
    return { id, ok: false, error: { code: 'remote.notJson', message: 'The command returned something that is not JSON.' } };
  }
}
