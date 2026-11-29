import { afterEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import type { PluginStorage } from '@/plugin-api';
import { chat, splitThinking, type Delta } from '@/plugins/builtin/ai-assistant/chat';
import { createConversation } from '@/plugins/builtin/ai-assistant/conversation';
import { createHistory, groupByDay, type ChatSession } from '@/plugins/builtin/ai-assistant/history';
import { DEFAULT_CONFIG, type AiConfig } from '@/plugins/builtin/ai-assistant/providers';

const ollama: AiConfig = { ...DEFAULT_CONFIG, model: 'qwen3:8b', configured: true };
const lmStudio: AiConfig = { ...ollama, provider: 'lmstudio', baseUrl: 'http://localhost:1234/v1' };
/** A streamed answer, `chunks` as they arrive (a line may be cut between two). */
const stream = (chunks: string[]) =>
  new Response(
    new ReadableStream({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(new TextEncoder().encode(chunk)));
        controller.close();
      },
    }),
  );
const lines = (...objects: object[]) => objects.map((o) => `${JSON.stringify(o)}\n`);
function memoryStorage(initial: Record<string, unknown> = {}): PluginStorage & { data: Record<string, unknown> } {
  const data = { ...initial };
  return {
    data,
    get: async <T>(key: string, fallback: T) => (key in data ? (structuredClone(data[key]) as T) : fallback),
    set: async (key, value) => void (data[key] = value),
    delete: async (key) => void delete data[key],
    keys: async () => Object.keys(data),
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('AI chat stream', () => {
  it('reads Ollama: text and thoughts apart, also when a line is cut between chunks', async () => {
    const answer = lines(
      { message: { content: '', thinking: 'C D E' } },
      { message: { content: 'C, F' } },
      { message: { content: ' and G' } },
    ).join('');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => stream([answer.slice(0, 30), answer.slice(30)])),
    );
    const deltas: Delta[] = [];
    await chat(ollama, [{ role: 'user', content: 'Chords in C?' }], (d) => deltas.push(d), new AbortController().signal);
    expect(deltas).toEqual([{ thinking: 'C D E' }, { text: 'C, F' }, { text: ' and G' }]);
    const body = JSON.parse((vi.mocked(fetch).mock.calls[0]![1] as RequestInit).body as string);
    expect(body).toMatchObject({ model: 'qwen3:8b', stream: true, options: { num_ctx: 8192 } });
  });

  it('reads the OpenAI-compatible events, skipping [DONE] and comments', async () => {
    const events = [
      'data: {"choices":[{"delta":{"content":"Am"}}]}\n',
      ': keep-alive\n',
      'data: {"choices":[{"delta":{"content":" Dm"}}]}\n',
      'data: [DONE]\n',
    ];
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => stream(events)),
    );
    let text = '';
    await chat(lmStudio, [], (d) => (text += d.text ?? ''), new AbortController().signal);
    expect(text).toBe('Am Dm');
    expect(vi.mocked(fetch).mock.calls[0]![0]).toBe('http://localhost:1234/v1/chat/completions');
  });

  it('turns a stream error into an AppError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => stream(lines({ error: 'model "x" not found' }))),
    );
    await expect(chat(ollama, [], () => {}, new AbortController().signal)).rejects.toMatchObject({ code: 'ai-assistant.failed' });
  });

  it('splits <think> thoughts off the text, also while they are still written', () => {
    expect(splitThinking('<think>C has no sharps</think>\n\nC, F, G')).toEqual({ thinking: 'C has no sharps', text: 'C, F, G' });
    expect(splitThinking('<think>still going')).toEqual({ thinking: 'still going', text: '' });
    expect(splitThinking('just text')).toEqual({ thinking: '', text: 'just text' });
  });
});

describe('AI chat history and conversation', () => {
  it('loads the stored chats (an interrupted answer counts as stopped) and saves a finished message at once', async () => {
    const storage = memoryStorage({
      history: {
        currentId: 'a',
        sessions: [
          {
            id: 'a',
            title: 'Hi',
            created: 1,
            updated: 1,
            model: 'm',
            turns: [{ id: 't', role: 'assistant', text: 'x', createdAt: 1, status: 'streaming' }],
          },
        ],
      },
    });
    const history = createHistory(storage);
    await history.loaded;
    expect(history.current().turns[0]!.status).toBe('stopped');

    const session = history.newSession('m');
    session.turns.push({ id: 'u', role: 'user', text: 'Which chords fit in C major?', createdAt: Date.now() });
    history.touch(session, 'm');
    expect(session.title).toBe('Which chords fit in C major?');
    expect((storage.data.history as { sessions: ChatSession[] }).sessions.map((s) => s.id)).toContain(session.id);
    history.dispose();
  });

  it('groups chats with messages by day and finds them by a word', () => {
    const at = (id: string, updated: number, text: string): ChatSession => ({
      id,
      title: text,
      created: updated,
      updated,
      model: '',
      turns: [{ id, role: 'user', text, createdAt: updated }],
    });
    const sessions = [at('a', 1, 'scales'), at('b', 3, 'chords'), at('c', 2, 'more chords'), { ...at('d', 4, ''), turns: [] }];
    const dayOf = (time: number) => (time < 2 ? 'old' : 'new');
    expect(groupByDay(sessions, '', dayOf).map((g) => [g.day, g.sessions.map((s) => s.id)])).toEqual([
      ['new', ['b', 'c']],
      ['old', ['a']],
    ]);
    expect(groupByDay(sessions, 'CHORD', dayOf).flatMap((g) => g.sessions.map((s) => s.id))).toEqual(['b', 'c']);
  });

  it('sends the question with the system prompt and the recent messages, streams the answer, and stops on request', async () => {
    const history = createHistory(memoryStorage());
    await history.loaded;
    const conversation = createConversation(shallowRef(ollama), history, () => 'de');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => stream(lines({ message: { content: '<think>hmm</think>C, F, G' } }))),
    );
    await conversation.send('Akkorde in C?');
    const [question, answer] = history.current().turns;
    expect(question).toMatchObject({ role: 'user', text: 'Akkorde in C?' });
    expect(answer).toMatchObject({ role: 'assistant', text: 'C, F, G', thinking: 'hmm', status: 'done', model: 'qwen3:8b' });
    const messages = JSON.parse((vi.mocked(fetch).mock.calls[0]![1] as RequestInit).body as string).messages;
    expect(messages[0]).toMatchObject({ role: 'system', content: expect.stringContaining('Answer in German') });

    // a stop keeps the answer as stopped; the busy flag goes back
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_, reject) =>
            init.signal!.addEventListener('abort', () => reject(new DOMException('stopped', 'AbortError'))),
          ),
      ),
    );
    const running = conversation.send('Und in G?');
    expect(conversation.busy.value).toBe(true);
    conversation.stop();
    await running;
    expect(conversation.busy.value).toBe(false);
    expect(history.current().turns.at(-1)).toMatchObject({ status: 'stopped' });
    const second = JSON.parse((vi.mocked(fetch).mock.calls[0]![1] as RequestInit).body as string).messages;
    expect(second.map((m: { role: string }) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    history.dispose();
  });

  it('keeps a failure on the answer as an error code', async () => {
    const history = createHistory(memoryStorage());
    await history.loaded;
    const conversation = createConversation(shallowRef(ollama), history, () => 'en');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))),
    );
    await conversation.send('Hello?');
    expect(history.current().turns.at(-1)).toMatchObject({ status: 'error', error: { code: 'ai-assistant.unreachable' } });
    history.dispose();
  });
});
