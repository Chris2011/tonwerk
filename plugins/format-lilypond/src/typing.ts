import { DRUM_NAMES as NAMED, DYNAMICS } from '@/plugin-api';
import { hintsFor, piecesOf, type CodeHint, type CodeHints, type CodePiece } from '@/shared/ui';
import { DRUM_NAMES, TUNINGS } from './names';

// shortcut: a comment over several lines has its colour on the first only; give `paint` the lines before when someone minds
const RULES = [
  [/%\{.*?(?:%\}|$)|%.*/y, 'remark'],
  [/"(?:[^"\\]|\\.)*"?/y, 'quote'],
  [/\\[A-Za-z]+(?:[-_][A-Za-z]+)*/y, 'name'],
  [/\\\d+|[#$][^\s{}()]+/y, 'value'],
  [/\\[^\sA-Za-z]/y, 'sign'],
  [/[A-Za-z]+[',]*/y, undefined],
  [/\d+(?:\/\d+)?\.*/y, 'value'],
  [/[{}<>|~()[\]]/y, 'sign'],
] as const;
export const paintLilyPond = (line: string): CodePiece[] => piecesOf(line, RULES);

/** Commands Tonwerk understands that people write by hand, by what their label is called. */
export const COMMANDS = {
  key: '\\key ',
  time: '\\time ',
  tempo: '\\tempo 4 = ',
  partial: '\\partial ',
  tuplet: '\\tuplet 3/2 { ',
  repeat: '\\repeat unfold 2 { ',
  addlyrics: '\\addlyrics { ',
  header: '\\header { title = "',
  staff: '\\new Staff { ',
  tab: '\\new TabStaff { ',
  drums: '\\new DrumStaff \\drummode { ',
  relative: '\\relative { ',
  palmMute: '\\palmMute ',
  deadNote: '\\deadNote ',
  glissando: '\\glissando ',
  harmonic: '\\harmonic ',
  letRing: '\\laissezVibrer ',
};
const commands = [
  ...Object.entries(COMMANDS).map(([name, text]) => ({ text, label: `format-lilypond.hints.${name}` })),
  ...DYNAMICS.map(({ name }) => ({ text: `\\${name}` })),
];
const plain = (words: string[]): CodeHint[] => words.map((text) => ({ text }));
/** What may stand behind a command. */
export const VALUES = {
  key: plain([
    ...['c', 'g', 'd', 'a', 'e', 'f', 'bes', 'es', 'as'].map((n) => `${n} \\major`),
    ...['a', 'e', 'b', 'fis', 'd', 'g', 'c'].map((n) => `${n} \\minor`),
  ]),
  time: plain(['4/4', '3/4', '2/4', '6/8', '9/8', '12/8', '2/2']),
};
const tunings = plain(Object.keys(TUNINGS).map((name) => `#${name}`));
/** The short names, as they are written: none begins like a note. */
const drums = Object.entries(NAMED).map(([name, midi]) => ({ text: DRUM_NAMES.get(midi)!, label: `drumNames.${name}` }));

/** What may follow; the labels are i18n keys. A single letter is a note: drums are offered from the second on. */
export function suggestLilyPond(before: string, all: boolean): CodeHints | undefined {
  if (before.includes('%') || before.replace(/\\"/g, '').split('"').length % 2 === 0) {
    return undefined;
  }
  const key = /\\key\s+([a-z]*(?:\s\\?[a-z]*)?)$/.exec(before);
  const time = /\\time\s+(\S*)$/.exec(before);
  if (key || time) {
    return key ? hintsFor(key[1]!, VALUES.key) : hintsFor(time![1]!, VALUES.time);
  }
  const tuning = /stringTunings\s*=\s*(#?[a-z-]*)$/.exec(before);
  if (tuning) {
    return hintsFor(tuning[1]!, tunings);
  }
  const command = /(?:^|[^\\])(\\[A-Za-z]*)$/.exec(before);
  if (command) {
    return hintsFor(command[1]!, commands);
  }
  const word = /(?:^|[\s<{])([a-z]*)$/.exec(before);
  // words of a song are no drums
  if (!word || (word[1]!.length < 2 && !all) || /\\(?:addlyrics|lyricmode)/.test(before)) {
    return undefined;
  }
  return hintsFor(word[1]!, word[1] ? drums : [...commands, ...drums]);
}
