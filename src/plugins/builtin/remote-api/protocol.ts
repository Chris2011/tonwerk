/**
 * The messages between the bridge (dev server) and the open Tonwerk tab, over the dev server's WebSocket. Shared by
 * both sides; no imports, so the server can load it too.
 */
export const EVENTS = {
  /** tab → bridge: "send requests to me" – on load, focus and when the tab becomes visible. */
  hello: 'tonwerk:remote:hello',
  /** bridge → tab: run a command (or list them). */
  request: 'tonwerk:remote:request',
  /** tab → bridge: the result. */
  response: 'tonwerk:remote:response',
} as const;

/** A request for the list of commands instead of running one. */
export const LIST = '__list';

export interface BridgeRequest {
  id: string;
  command: string;
  params?: unknown;
}

export type BridgeResponse =
  | { id: string; ok: true; value: unknown }
  | { id: string; ok: false; error: { code: string; message: string; params?: Record<string, unknown> } };

/** A command as the API lists it. */
export interface CommandInfo {
  id: string;
  title: string;
  category?: string;
  enabled: boolean;
}
