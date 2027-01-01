import { DYNAMICS } from '@/plugin-api';
import { hintsFor, piecesOf, type CodeHint, type CodeHints, type CodePiece } from '@/shared/ui';

const RULES = [
  [/^%%\S+/y, 'name'],
  [/%.*/y, 'remark'],
  [/^[A-Za-z]:/y, 'name'],
  [/\[[A-Za-z]:[^\]]*\]?/y, 'name'],
  [/"[^"]*"?/y, 'quote'],
  [/![^!\s]*!?/y, 'value'],
  [/\d+\/*\d*|\/+\d*/y, 'value'],
  [/[[\](){}|:~<>&-]/y, 'sign'],
] as const;
/** Lines of words: their signs mean nothing. */
const TEXT = /^([ABCDFGHNORSTWZw]:)(.*)$/;

export function paintAbc(line: string): CodePiece[] {
  const [, name, words] = TEXT.exec(line) ?? [];
  return name ? [{ text: name, tone: 'name' }, { text: words! }] : piecesOf(line, RULES);
}

/** The lines Tonwerk understands that people write by hand. */
export const FIELDS = ['T', 'M', 'L', 'Q', 'K', 'w'] as const;
const fields = FIELDS.map((name) => ({ text: `${name}:`, label: `format-abc.hints.${name}` }));
const levels = DYNAMICS.map(({ name }) => ({ text: `!${name}!` }));
const plain = (words: string): CodeHint[] => words.split(' ').map((text) => ({ text }));
/** What may stand behind a field. */
export const VALUES: Record<string, CodeHint[]> = {
  K: plain('C G D A E F Bb Eb Ab Am Em Bm F#m Dm Gm Cm'),
  M: plain('4/4 3/4 2/4 6/8 9/8 12/8 2/2'),
  L: [
    { text: '1/4', label: 'format-abc.hints.quarter' },
    { text: '1/8', label: 'format-abc.hints.eighth' },
    { text: '1/16', label: 'format-abc.hints.sixteenth' },
  ],
  Q: [
    { text: '1/4=', label: 'format-abc.hints.quarters' },
    { text: '3/8=', label: 'format-abc.hints.dotted' },
  ],
};

/** What may follow; the labels are i18n keys. A letter that is a note is never one of a field, unless asked for. */
export function suggestAbc(before: string, all: boolean): CodeHints | undefined {
  const [, name, value] = /(?:^|\[)([KMLQ]):\s*([^\]\s]*)$/.exec(before) ?? [];
  if (name) {
    return hintsFor(value!, VALUES[name]!);
  }
  if (before.includes('%') || /^[A-Za-z]:/.test(before) || before.split('"').length % 2 === 0) {
    return undefined;
  }
  const level = /^(?:[^!]*![^!]*!)*[^!]*(![a-z]*)$/.exec(before);
  if (level) {
    return hintsFor(level[1]!, levels);
  }
  return /^[A-Za-z]?$/.test(before) && (before || all) ? hintsFor(before, fields) : all ? hintsFor('', levels) : undefined;
}
