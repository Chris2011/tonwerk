import type { TextProblem } from '@/plugin-api';
import { Reader } from './readLilyPond';
import { Source } from './source';

const ENDS: Record<string, string> = { '{': '}', '<<': '>>', '<': '>' };

/** The first bracket without its other half: what follows it cannot be told right. */
function bracket(text: string): { at: number; word: string; open: boolean } | undefined {
  const src = new Source(text);
  const open: { at: number; word: string }[] = [];
  while (true) {
    src.space();
    if (src.end) {
      return open.length ? { ...open.at(-1)!, open: true } : undefined;
    }
    // the < of a swell and the > of an accent are no brackets
    if (src.string() !== undefined || src.match(/\\[^A-Za-z\s]|[-^_]>/y)) {
      continue;
    }
    if (/[#$]/.test(src.peek())) {
      src.scheme();
      continue;
    }
    const at = src.at;
    const top = open.at(-1);
    const word = (top?.word === '<' && src.match(/>/y)?.[0]) || src.match(/<<|>>|[{}<>]/y)?.[0];
    if (!word) {
      src.at++;
    } else if (ENDS[word]) {
      open.push({ at, word });
    } else if (top && ENDS[top.word] === word) {
      open.pop();
    } else {
      return top ? { ...top, open: true } : { at, word, open: false };
    }
  }
}

/** What is wrong with a LilyPond text, by its line. What Tonwerk only leaves out, and bars of a wrong length, are no errors. */
export function checkLilyPond(text: string): TextProblem[] {
  const problems: TextProblem[] = [];
  const tell = (what: string, line: number, word = '', error = false) =>
    problems.push({ line, text: `format-lilypond.problems.${what}`, params: { word }, ...(error && { error }) });
  const lost = bracket(text);
  if (lost) {
    tell(lost.open ? 'open' : 'close', text.slice(0, lost.at).split('\n').length, lost.open ? ENDS[lost.word] : lost.word, true);
    return problems;
  }
  try {
    const { scores, silent } = new Reader(text, tell);
    if (!scores.length && !silent && !problems.some((p) => p.error)) {
      tell('empty', 1, '', true);
    }
  } catch {
    tell('other', 1, '', true);
  }
  return problems;
}
