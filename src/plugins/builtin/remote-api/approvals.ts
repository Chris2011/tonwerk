import { shallowReactive, shallowRef } from 'vue';
import type { PluginContext } from '@/plugin-api';

/** For good, until this page is closed, or not at all (until then). */
export type Answer = 'always' | 'once' | 'never';
/** `unanswered`: nobody was there; the program is asked about again when it comes back. */
export type Verdict = 'allowed' | 'refused' | 'unanswered';

interface Question {
  program: string;
  /** The title of the first command it came for. */
  wants: string;
  settle: (verdict: Verdict) => void;
  verdict: Promise<Verdict>;
}

/** How long a request waits for the person; the bridge waits a little longer (`ASKING_MS`). */
export const PATIENCE_MS = 60_000;
const KEY = 'programs';

/**
 * The name a program goes by, from its User-Agent without the version ("mcp claude-code/2.1 (cli)" → "claude-code"), so that an
 * update is no new program. It is what the program says of itself: the question keeps out what nobody started on purpose, not a
 * program that lies about its name.
 */
export function programOf(caller: string): string {
  const name = caller.replace(/^mcp /, '').split(/[\s/]/)[0]!;
  return name.replace(/[^\w.@-]/g, '').slice(0, 40) || 'unknown';
}

/** Who may use Tonwerk: asks once for every program, and remembers. */
export function createApprovals(storage: PluginContext['storage']) {
  /** Allowed for good, as stored; other tabs change it too. */
  const stored = shallowRef<string[]>([]);
  /** Answers that hold until the page is closed. */
  const session = shallowReactive(new Map<string, Exclude<Answer, 'always'>>());
  /** One question per program, the first one is shown. */
  const questions = shallowReactive<Question[]>([]);

  const load = async () => (stored.value = await storage.get<string[]>(KEY, []));
  async function store(change: (programs: string[]) => string[]): Promise<void> {
    stored.value = change(await load());
    await storage.set(KEY, stored.value);
  }

  /** Takes a question away; false if it is gone already: only the first answer counts. */
  function remove(question: Question): boolean {
    const at = questions.indexOf(question);
    return at >= 0 && questions.splice(at, 1).length > 0;
  }

  function ask(program: string, wants: string): Question {
    let settle!: Question['settle'];
    const verdict = new Promise<Verdict>((resolve) => (settle = resolve));
    const question: Question = { program, wants, settle, verdict };
    questions.push(question);
    const timer = setTimeout(() => settle('unanswered'), PATIENCE_MS);
    void verdict.then(() => {
      clearTimeout(timer);
      remove(question);
    });
    return question;
  }

  return {
    stored,
    session,
    questions,
    load,
    /** Whether a program may run a command; `onAsk` is called when that waits for the person. */
    async check(program: string, wants: string, onAsk: () => void): Promise<Verdict> {
      const allowed = (await load()).includes(program);
      const answer = session.get(program);
      if (answer) {
        return answer === 'once' ? 'allowed' : 'refused';
      }
      if (allowed) {
        return 'allowed';
      }
      onAsk();
      return (questions.find((q) => q.program === program) ?? ask(program, wants)).verdict;
    },
    async answer(question: Question, answer: Answer): Promise<void> {
      if (!remove(question)) {
        return;
      }
      const { program, settle } = question;
      if (answer === 'always') {
        // not stored (no room, private window): it holds for now
        await store((programs) => [...programs.filter((p) => p !== program), program]).catch(() => session.set(program, 'once'));
      } else {
        session.set(program, answer);
      }
      settle(answer === 'never' ? 'refused' : 'allowed');
    },
    /** As if it had never come: the next time it is asked about again. */
    async forget(program: string): Promise<void> {
      session.delete(program);
      await store((programs) => programs.filter((p) => p !== program));
    },
    /** The plugin is switched off: nobody gets in any more. */
    close: () => [...questions].forEach((q) => q.settle('unanswered')),
  };
}

export type Approvals = ReturnType<typeof createApprovals>;
