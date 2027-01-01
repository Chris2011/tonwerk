import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApprovals, PATIENCE_MS, programOf } from '@/plugins/builtin/remote-api/approvals';

function setup(stored: string[] = []) {
  const data = new Map<string, unknown>([['programs', stored]]);
  const open = () =>
    createApprovals({
      get: async <T>(key: string, fallback: T) => (data.get(key) as T) ?? fallback,
      set: async (key: string, value: unknown) => void data.set(key, value),
      delete: async (key: string) => void data.delete(key),
      keys: async () => [...data.keys()],
    });
  return { approvals: open(), open, data };
}
const asked = (approvals: ReturnType<typeof createApprovals>, count = 1) =>
  vi.waitFor(() => expect(approvals.questions).toHaveLength(count));

describe('programs that want to use Tonwerk', () => {
  afterEach(() => vi.useRealTimers());

  it('go by their name, without version, kind or anything odd', () => {
    expect(programOf('mcp claude-code/2.1.0 (cli)')).toBe('claude-code');
    expect(programOf('curl/8.4.0')).toBe('curl');
    expect(programOf('<b>x</b>\u202e')).toBe('bx');
    expect(programOf('mcp ')).toBe('unknown');
    expect(programOf('a'.repeat(99))).toHaveLength(40);
  });

  it('are asked about once, all their requests wait for that answer', async () => {
    const { approvals, open } = setup();
    const onAsk = vi.fn();
    const both = Promise.all([approvals.check('curl', 'First', onAsk), approvals.check('curl', 'Second', onAsk)]);
    await asked(approvals);
    expect(approvals.questions[0]).toMatchObject({ program: 'curl', wants: 'First' });
    await approvals.answer(approvals.questions[0]!, 'always');
    expect(await both).toEqual(['allowed', 'allowed']);
    expect(onAsk).toHaveBeenCalledTimes(2);
    // also after the page was closed, and only this one
    expect(await open().check('curl', 'x', onAsk)).toBe('allowed');
    expect(onAsk).toHaveBeenCalledTimes(2);
    expect(approvals.questions).toHaveLength(0);
  });

  it('are refused, or let in, until the page is closed', async () => {
    const { approvals, open, data } = setup();
    const ask = [approvals.check('bad', 'x', vi.fn()), approvals.check('good', 'x', vi.fn())];
    await asked(approvals, 2);
    await approvals.answer(approvals.questions[0]!, 'never');
    await asked(approvals, 1);
    await approvals.answer(approvals.questions[0]!, 'once');
    expect(await Promise.all(ask)).toEqual(['refused', 'allowed']);
    expect(await approvals.check('bad', 'x', vi.fn())).toBe('refused');
    expect(await approvals.check('good', 'x', vi.fn())).toBe('allowed');
    expect(data.get('programs')).toEqual([]);

    const later = open();
    void later.check('good', 'x', vi.fn());
    await asked(later);
  });

  it('count the first answer only', async () => {
    const { approvals, data } = setup();
    const verdict = approvals.check('bad', 'x', vi.fn());
    await asked(approvals);
    const question = approvals.questions[0]!;
    await Promise.all([approvals.answer(question, 'never'), approvals.answer(question, 'always')]);
    expect(await verdict).toBe('refused');
    expect(data.get('programs')).toEqual([]);
  });

  it('are asked about again once forgotten, in this tab and the others', async () => {
    const { approvals, open } = setup(['curl', 'other']);
    const tab = open();
    expect(await tab.check('curl', 'x', vi.fn())).toBe('allowed');
    await approvals.forget('curl');
    void tab.check('curl', 'x', vi.fn());
    await asked(tab);
    expect(approvals.stored.value).toEqual(['other']);
  });

  it('do not get in when nobody answers, and are asked about the next time', async () => {
    vi.useFakeTimers();
    const { approvals } = setup();
    const first = approvals.check('curl', 'x', vi.fn());
    await vi.advanceTimersByTimeAsync(PATIENCE_MS + 1);
    expect(await first).toBe('unanswered');
    expect(approvals.questions).toHaveLength(0);
    void approvals.check('curl', 'x', vi.fn());
    await vi.advanceTimersByTimeAsync(1);
    expect(approvals.questions).toHaveLength(1);
  });
});
