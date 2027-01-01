import { DRUM_NAMES, DYNAMICS } from '@/plugin-api';
import { hintsFor, piecesOf, type CodeHint, type CodeHints, type CodePiece } from '@/shared/ui';

const RULES = [
  [/\/\/.*|\/\*.*?(?:\*\/|$)/y, 'remark'],
  [/\\[A-Za-z]+/y, 'name'],
  [/"[^"]*"?/y, 'quote'],
  // a fret on its string, a note with its octave
  [/(?:\d+|x|-)\.\d+|[A-Za-z]+[#b]*\d*/iy, undefined],
  [/[.:]?\d+/y, 'value'],
  [/[(){}|*-]/y, 'sign'],
] as const;
export const paintTex = (line: string): CodePiece[] => piecesOf(line, RULES);

const hint = (label: string, text: string): CodeHint => ({ text, label: `format-alphatex.hints.${label}` });
const plain = (words: string[]): CodeHint[] => words.map((text) => ({ text }));
/** Commands that change something in a part. */
export const COMMANDS = [
  hint('title', '\\title "'),
  hint('tempo', '\\tempo '),
  hint('ts', '\\ts '),
  hint('ks', '\\ks '),
  hint('tuning', '\\tuning '),
  hint('capo', '\\capo '),
];
/** What may stand behind a command. */
export const VALUES: Record<string, CodeHint[]> = {
  ts: plain(['(4 4)', '(3 4)', '(2 4)', '(6 8)', '(9 8)', '(12 8)', '(2 2)']),
  ks: plain('c g d a e f bb eb ab aminor eminor bminor dminor gminor cminor'.split(' ')),
  tuning: [
    hint('guitar', '(E4 B3 G3 D3 A2 E2)'),
    hint('dropD', '(E4 B3 G3 D3 A2 D2)'),
    hint('bass', '(G2 D2 A1 E1)'),
    hint('ukulele', '(A4 E4 C4 G4)'),
  ],
};
/** In braces right behind a note. */
export const OF_NOTE = [
  hint('hammer', 'h'),
  hint('slide', 'sl'),
  hint('bend', 'b (0 4)'),
  hint('vibrato', 'v'),
  hint('palmMute', 'pm'),
  hint('letRing', 'lr'),
  hint('harmonic', 'nh'),
  hint('dead', 'x'),
];
/** In braces, also behind a length. */
export const OF_BEAT = [hint('level', 'dy '), hint('dot', 'd'), hint('triplet', 'tu 3'), hint('chord', 'ch "'), hint('lyrics', 'lyrics "')];
const levels = plain(DYNAMICS.map((d) => d.name));
/** alphaTab's names of the drums. */
export const DRUMS: Record<string, string> = {
  kick: 'Kick (hit) 2',
  snare: 'Snare (hit)',
  rim: 'Snare (side stick)',
  clap: 'Hand Clap (hit)',
  hihat: 'Hi-Hat (closed)',
  pedal: 'Pedal Hi-Hat (hit)',
  open: 'Hi-Hat (open)',
  lowtom: 'Low Tom (hit)',
  midtom: 'Mid Tom (hit)',
  hightom: 'High Floor Tom (hit)',
  floortom: 'Very Low Tom (hit)',
  crash: 'Crash high (hit)',
  ride: 'Ride (middle)',
  bell: 'Ride (bell)',
  splash: 'Splash (hit)',
  china: 'China (hit)',
  cowbell: 'Cowbell medium (hit)',
  tambourine: 'Tambourine (hit)',
  shaker: 'Left Maraca (hit)',
};
const drums = Object.keys(DRUM_NAMES).map((name) => ({ text: `"${DRUMS[name]}"`, label: `drumNames.${name}` }));

/** What may follow; the labels are i18n keys. */
export function suggestTex(before: string, all: boolean): CodeHints | undefined {
  const quoted = before.split('"').length % 2 === 0;
  if (/\/[/*]/.test(before)) {
    return undefined;
  }
  const [, name, value] = /\\(ts|ks|tuning)\s+(\S.*)?$/.exec(before) ?? [];
  if (name) {
    return hintsFor(value ?? '', VALUES[name]!);
  }
  const [, note, inside] = /(\S*)\s*\{([^{}]*)$/.exec(before) ?? [];
  if (inside !== undefined) {
    const level = /(?:^|\s)dy\s+([a-z]*)$/.exec(inside);
    const word = /(?:^|\s)([a-z]*)$/.exec(inside);
    if (level) {
      return hintsFor(level[1]!, levels);
    }
    // what a line with a command has in braces is for the page
    if (quoted || !word || /^\s*\\/.test(before) || (inside && !word[1] && !all)) {
      return undefined;
    }
    // 3.6 is a fret on its string, 3.6.4 has a length
    const long = /\.\d+$/.test(note!) && !/^\(?(?:\d+|x|-)\.\d+$/i.test(note!);
    return hintsFor(word[1]!, long ? OF_BEAT : [...OF_NOTE, ...OF_BEAT]);
  }
  if (/^\s*\\[a-z]+\s/i.test(before)) {
    return undefined;
  }
  const drum = quoted && /"[^"]*$/.exec(before);
  if (drum) {
    return hintsFor(drum[0], drums);
  }
  const command = /(?:^|\s)(\\[a-z]*)$/i.exec(before);
  if (command) {
    return hintsFor(command[1]!, COMMANDS);
  }
  return all && /(?:^|\s)$/.test(before) ? hintsFor('', [...COMMANDS, ...drums]) : undefined;
}
