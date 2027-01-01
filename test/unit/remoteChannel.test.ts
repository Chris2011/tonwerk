import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { streamChannel } from '@/plugins/builtin/remote-api/channel';
import { EVENTS, TAB_PATH } from '@/plugins/builtin/remote-api/protocol';

/** The tab's side of the package `tonwerk-bridge`. */
class FakeStream extends EventTarget {
  static readonly CLOSED = 2;
  static opened: FakeStream[] = [];
  readyState = 1;
  constructor(readonly url: string) {
    super();
    FakeStream.opened.push(this);
  }
  close() {
    this.readyState = 2;
  }
  tell(event: string, data: unknown) {
    this.dispatchEvent(new MessageEvent(event, { data: JSON.stringify(data) }));
  }
}
const on = { request: vi.fn(), active: vi.fn() };
beforeEach(() => {
  FakeStream.opened = [];
  vi.stubGlobal('EventSource', FakeStream);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('opens one stream, passes requests on and posts the answers', () => {
  const post = vi.fn(async () => new Response());
  vi.stubGlobal('fetch', post);
  const channel = streamChannel(on);
  channel.hello();
  channel.hello(); // every focus says hello
  expect(FakeStream.opened.map((s) => s.url)).toEqual([TAB_PATH]);
  FakeStream.opened[0]!.tell(EVENTS.request, { id: '1', command: 'project.get' });
  expect(on.request).toHaveBeenCalledWith({ id: '1', command: 'project.get' });
  channel.send(EVENTS.response, { id: '1', ok: true });
  expect(post).toHaveBeenCalledWith(TAB_PATH, { method: 'POST', body: '{"event":"tonwerk:remote:response","data":{"id":"1","ok":true}}' });
});

it('lets go when another tab takes over, and comes back with the next hello', () => {
  const channel = streamChannel(on);
  channel.hello();
  FakeStream.opened[0]!.tell(EVENTS.active, { active: false });
  expect(FakeStream.opened[0]!.readyState).toBe(FakeStream.CLOSED);
  expect(on.active).toHaveBeenLastCalledWith({ active: false });
  channel.hello();
  expect(FakeStream.opened).toHaveLength(2);
  channel.close();
  expect(FakeStream.opened[1]!.readyState).toBe(FakeStream.CLOSED);
});
