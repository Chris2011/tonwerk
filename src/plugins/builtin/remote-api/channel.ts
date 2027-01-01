import { EVENTS, TAB_PATH, type BridgeRequest } from './protocol';

/** The way from this tab to the bridge and back. */
export interface Channel {
  /** "Send requests to me". */
  hello(): void;
  send(event: string, data: unknown): void;
  close(): void;
}
interface Listeners {
  request(request: BridgeRequest): void;
  active(state: { active: boolean }): void;
}

/** In development Vite's WebSocket, in the package `tonwerk-bridge` a stream of its own; none elsewhere. */
export function openChannel(on: Listeners): Channel | undefined {
  const hot = import.meta.hot;
  if (!hot) {
    return import.meta.env.MODE === 'bridge' ? streamChannel(on) : undefined;
  }
  hot.on(EVENTS.request, on.request);
  hot.on(EVENTS.active, on.active);
  return {
    hello: () => hot.send(EVENTS.hello, {}),
    send: (event, data) => hot.send(event, data),
    close: () => {
      hot.off(EVENTS.request, on.request);
      hot.off(EVENTS.active, on.active);
    },
  };
}

/**
 * Server-sent events to the tab, POST back. Opening the stream is the hello; the browser opens it again by itself when
 * the bridge comes back. A tab that is no longer the one closes it: a browser keeps only six connections to an address.
 */
export function streamChannel(on: Listeners): Channel {
  let stream: EventSource | undefined;
  const close = () => {
    stream?.close();
    stream = undefined;
  };
  return {
    hello() {
      if (stream && stream.readyState !== EventSource.CLOSED) {
        return;
      }
      stream = new EventSource(TAB_PATH);
      stream.addEventListener(EVENTS.request, ({ data }) => on.request(JSON.parse(data)));
      stream.addEventListener(EVENTS.active, ({ data }) => {
        const state = JSON.parse(data) as { active: boolean };
        if (!state.active) {
          close();
        }
        on.active(state);
      });
      stream.addEventListener('error', () => on.active({ active: false }));
    },
    // the bridge is gone: the program that asked is told so by its own connection
    send: (event, data) => void fetch(TAB_PATH, { method: 'POST', body: JSON.stringify({ event, data }) }).catch(() => {}),
    close,
  };
}
