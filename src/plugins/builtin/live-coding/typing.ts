import { DRUM_NAMES } from '@/plugin-api';
import { hintsFor, piecesOf, type CodeHints } from '@/shared/ui';
import { CHANGE_NAMES } from './pattern';
import { PARTS } from './program';

const CHANGE = CHANGE_NAMES.join('|');
const RULES = [
  [/\/\/.*/y, 'remark'],
  [/^\s*[a-z]+\s*:/iy, 'name'],
  [/"[^"]*"?/y, 'quote'],
  [new RegExp(`(?<=\\s)\\.?(?:${CHANGE})\\b`, 'iy'), 'name'],
  // the number of a drum, `#81`, is its name
  [/#\d+/y, undefined],
  [/\d+/y, 'value'],
  // a note with its octave: that comma is no sign
  [/[a-z][a-z#',]*/iy, undefined],
  [/[[\]<>()|*_,]/y, 'sign'],
] as const;
export const paintPattern = (line: string) => piecesOf(line, RULES);

/** The number each change begins with; it is what the help shows. */
const NUMBERS: Record<string, string> = { fast: ' 2', slow: ' 2', up: ' 12', down: ' 12', volume: ' 60', every: ' 4 ' };
const starts = [...Object.keys(PARTS), 'tempo'].map((part) => ({
  text: `${part}: `,
  label: part === 'tempo' ? 'live-coding.hints.tempo' : `live-coding.parts.${part}`,
}));
const drums = Object.keys(DRUM_NAMES).map((name) => ({ text: name, label: `drumNames.${name}` }));
const changes = (dot: string) =>
  CHANGE_NAMES.map((name) => ({ text: `${dot}${name}${NUMBERS[name] ?? ''}`, label: `live-coding.hints.${name}` }));

/** What may follow; the labels are i18n keys. */
export function suggestPattern(before: string, all: boolean): CodeHints | undefined {
  if (before.includes('//')) {
    return undefined;
  }
  const start = /^\s*([a-z]*)$/i.exec(before);
  if (start) {
    return start[1] || all ? hintsFor(start[1]!, starts) : undefined;
  }
  const inner = /\s\.every\s+\d+\s+([a-z]*)$/i.exec(before);
  if (inner) {
    return hintsFor(inner[1]!, changes(''));
  }
  const change = /\s(\.[a-z]*)$/i.exec(before);
  if (change) {
    return hintsFor(change[1]!, changes('.'));
  }
  const word = /(?:[\s[(<:])([a-z]*)$/i.exec(before);
  return word && /^\s*drums\s*:/i.test(before) && !/\s\./.test(before) && (word[1] || all) ? hintsFor(word[1]!, drums) : undefined;
}
