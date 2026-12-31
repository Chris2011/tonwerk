import { DRUM_NAMES } from '@/plugin-api';
import { hintsFor, piecesOf, type CodeHints, type CodePiece } from '@/shared/ui';
import { LINES, STRINGS, TEXTS } from './names';

const RULES = [
  [/(?<=^|\s)\/\/.*/y, 'remark'],
  [new RegExp(`^\\s*(?:${LINES.join('|')})\\s*:`, 'iy'), 'name'],
  [/(?:tempo|time|key)=/iy, 'name'],
  [/"[^"]*"?/y, 'quote'],
  [/#\d+/y, undefined],
  [/![a-z]+|\d+t?\.?/iy, 'value'],
  [/[()|~*_:]/y, 'sign'],
] as const;
const TEXT = new RegExp(`^(\\s*(?:${TEXTS.join('|')})\\s*:)(.*)$`, 'i');

export function paintTonScript(line: string): CodePiece[] {
  const [, name, words] = TEXT.exec(line) ?? [];
  return name ? [{ text: name, tone: 'name' }, { text: words! }] : piecesOf(line, RULES);
}

const settings = LINES.map((name) => ({ text: `${name}: `, label: `format-tonscript.lines.${name}` }));
const drums = Object.keys(DRUM_NAMES).map((name) => ({ text: name, label: `drumNames.${name}` }));

/** What may follow; the labels are i18n keys. A single letter is a note: words are offered from the second on. */
export function suggestTonScript(before: string, all: boolean): CodeHints | undefined {
  if (/(^|\s)\/\//.test(before) || TEXT.test(before)) {
    return undefined;
  }
  const tab = /^\s*tab\s*:\s*([a-z]*)$/i.exec(before);
  if (tab) {
    return hintsFor(
      tab[1]!,
      Object.keys(STRINGS).map((text) => ({ text })),
    );
  }
  const word = /(?:^|[\s(])([a-z]*)$/i.exec(before);
  if (!word || (word[1]!.length < 2 && !all)) {
    return undefined;
  }
  return hintsFor(word[1]!, /^\s*[a-z]*$/i.test(before) ? [...settings, ...drums] : drums);
}
