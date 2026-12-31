import { hintsFor, piecesOf, type CodeHints } from '@/shared/ui';

const WORDS =
  'const|let|for|of|in|if|else|while|return|function|new|true|false|null|undefined|break|continue|await|async|throw|class|switch|case';
const RULES = [
  [/\/\/.*/y, 'remark'],
  [/'(?:[^'\\]|\\.)*'?|"(?:[^"\\]|\\.)*"?|`(?:[^`\\]|\\.)*`?/y, 'quote'],
  [new RegExp(`(?:${WORDS})\\b`, 'y'), 'name'],
  [/tw(?:\.\w+)?\b/y, 'name'],
  [/\d+(?:\.\d+)?/y, 'value'],
  [/[A-Za-z_$][\w$]*/y, undefined],
  [/[()[\]{}=<>+\-*/%!?:;,.&|]/y, 'sign'],
] as const;
/** JavaScript, a line at a time: text over several lines is not known as such. */
export const paintScript = (line: string) => piecesOf(line, RULES);

/** What `tw` can do, as the help shows it; the texts are `scripting.help.<name>`. */
export const MEMBERS = {
  pattern: "tw.pattern('drums: kick snare', { bar: 1, bars: 4 })",
  tempo: 'tw.tempo(120)',
  key: "tw.key('Am')",
  addTrack: "tw.addTrack('Bass', 'bass')",
  track: "tw.track('Bass')",
  tracks: 'tw.tracks',
  song: 'tw.song.bars',
  scale: "tw.scale('Am')",
  chordOf: "tw.chordOf('Am', 1)",
  chords: "tw.chords('Am', 8)",
  writeChords: "tw.writeChords([{ start: 0, length: 4, name: 'Am' }])",
  pick: "tw.pick(['c', 'e', 'g'])",
  play: 'tw.play()',
  print: "tw.print('hello')",
  run: "tw.run('track.add', { … })",
} as const;
/** What a track can do. */
export const OF_TRACK = {
  add: "track.add({ start: 0, length: 1, note: 'c' })",
  change: 'track.change((n) => ({ ...n, note: n.note + 12 }))',
  notes: 'track.notes',
  set: 'track.set({ volumeDb: -6 })',
} as const;

const members = Object.keys(MEMBERS).map((name) => ({ text: name, label: `scripting.help.${name}` }));

/** What may follow; the labels are i18n keys. */
export function suggestScript(before: string): CodeHints | undefined {
  const typed = /(?:^|[^\w.])tw\.(\w*)$/.exec(before)?.[1];
  return typed === undefined || before.includes('//') ? undefined : hintsFor(typed, members);
}
