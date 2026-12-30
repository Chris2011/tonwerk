/** What a text goes without: it is so anyway, or only for the page. */
const NOISE = /\\(?:clef treble|tabFullNotation|voiceOne|voiceTwo)(?: |$)/g;
const STANDARD = "stringTunings = \\stringTuning <e, a, d g b e'>";

/** A length only where it changes. */
function shorten(bars: string[]): string[] {
  let last = '';
  return bars.map((bar) =>
    bar.replace(/(\\\w+)|(<[^>]*>|[A-Za-z]+[',]*)(\d+\.*(?:\*\d+\/\d+)?)/g, (all, command: string, note: string, length: string) => {
      if (command) {
        return all;
      }
      const same = length === last;
      last = length;
      return same ? note : all;
    }),
  );
}
/** The bars of a voice, with key, meter and tempo on a line before them. */
const voiceOf = (lines: string[]) =>
  shorten(lines.map((l) => l.trim().replace(NOISE, '')).filter((l) => l && l !== '\\bar "|."')).flatMap((bar, i) => {
    const settings = i ? '' : /^(?:\\(?:clef \S+|key \S+ \\\w+|time \S+|tempo 4 = \d+) )*/.exec(bar)![0];
    return [settings.trim(), bar.slice(settings.length)].filter(Boolean);
  });
const wordsOf = (line: string) =>
  `\\addlyrics { ${/\\lyricmode \{ (?:\\set stanza = "\d+\." )?(.*) \}$/
    .exec(line)![1]!
    .replace(/"([\p{L}'’,.!?;:]+)"/gu, '$1')
    .replace(/(?: _)+$/, '')} }`;
const deeper = (lines: string[]) => lines.map((l) => `  ${l}`);

/** The LilyPond source `writeLilyPond` makes of one part, for people: without what is for the page and the MIDI file. */
export function tidyLilyPond(source: string): string {
  const lines = source.split('\n');
  const header = lines.filter((l) => /^ {2}(?:title|composer) = /.test(l)).map((l) => l.trim());
  const score = lines.slice(lines.indexOf('\\score {') + 2).filter((l) => l.startsWith('    '));
  const chords = score.filter((l) => l.startsWith('    \\new ChordNames')).map((l) => l.trim());
  const piano = score.some((l) => l.startsWith('    \\new PianoStaff'));
  const staves: string[][] = [];
  let voices: { drums: boolean; bars: string[] }[] = [];
  let words: string[] = [];
  let head = '';
  for (const line of score) {
    const [, staff, given] = /^ {4}\\new ((?:Drum|Tab)?Staff) \\with \{(.*)\} <<$/.exec(line) ?? [];
    if (staff) {
      const tuning = /stringTunings = \\stringTuning <[^>]*>/.exec(given!)?.[0];
      head = `\\new ${staff}${tuning && tuning !== STANDARD ? ` \\with { ${tuning} }` : ''}`;
      [voices, words] = [[], []];
    } else if (/^ {6}\\new \w*Voice/.test(line)) {
      voices.push({ drums: line.includes('\\drummode'), bars: [] });
    } else if (line.startsWith('      \\new Lyrics')) {
      words.push(wordsOf(line));
    } else if (line.startsWith('        ')) {
      voices.at(-1)!.bars.push(line);
    } else if (line === '    >>' && head) {
      const [first, ...others] = voices.map((v) => [v.drums ? '\\drummode {' : '{', ...deeper(voiceOf(v.bars)), '}']);
      const music = others.length
        ? [`${head} <<`, ...deeper([first!, ...others].flatMap(([open, ...rest]) => [`\\new TabVoice ${open}`, ...rest])), '>>']
        : [`${head} ${first![0]}`, ...first!.slice(1)];
      staves.push([...music, ...words]);
      head = '';
    }
  }
  const music = piano ? ['\\new PianoStaff <<', ...deeper(staves.flat()), '>>'] : staves.flat();
  return `${[`\\header { ${header.join(' ')} }`, ...(chords.length ? ['<<', ...deeper([...chords, ...music]), '>>'] : music)].join('\n')}\n`;
}
