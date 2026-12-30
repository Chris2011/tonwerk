/** What alphaTab writes though it is so anyway. */
const NOISE = /^\s*\\(displaytranspose 0|accidentals \w+|simile none|ottava regular|clef (g2|neutral))\s*$|^\s*(volume 15|balance 8)\s*$/;
/** Keys written with flats, as alphaTab names them; in the others its flats become sharps. */
const FLATS = /^(f|bb|eb|ab|db|gb|cb|dminor|gminor|cminor|fminor|bbminor|ebminor|abminor)$/i;
const SHARP: Record<string, string> = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };

/** The alphaTex alphaTab writes, for people: one line a bar, a length only where it changes, without what goes without saying. */
export function tidyTex(tex: string): string {
  const out: string[] = [];
  let bar: string[] = [];
  let flats = false;
  let length = '';
  const flush = (end = '') => {
    if (bar.length || end) {
      out.push(`  ${[...bar, end].filter(Boolean).join(' ')}`);
      bar = [];
    }
  };
  const lines = tex
    // the name of a tuning, and the short name of a track
    .replace(/ \{\s*label "[^"]*"\s*\}/g, '')
    .replace(/(\\track \()("[^"]*") "[^"]*"\)/g, '$1$2)')
    .replace(/^\s*(volume 15|balance 8)\s*\n/gm, '')
    .split('\n');
  for (const line of lines.map((l) => l.trim())) {
    if (!line || NOISE.test(line)) {
      continue;
    }
    if (line === '|') {
      flush('|');
      continue;
    }
    const beat = /^(\(.*\)|"[^"]*"|[^\s{]+?)(?:\{(\w*)\})?\.(\d+)(?:\s*\{(.*)\})?$/.exec(line);
    if (!beat) {
      flush();
      if (line.startsWith('\\ks')) {
        flats = FLATS.test(line.slice(4).trim());
      }
      if (/^\\(staff|track)/.test(line)) {
        length = '';
      }
      out.push(line);
      continue;
    }
    const effects = (beat[4] ?? '').replace(/\s*instrument \w+/, '').trim();
    const written = beat[3] === length ? '' : `.${beat[3]}`;
    length = beat[3]!;
    // names of drums are no notes
    const notes = beat[1]!.includes('"') || flats ? beat[1]! : beat[1]!.replace(/\b([A-G]b)(?=-?\d)/g, (name) => SHARP[name] ?? name);
    bar.push(`${notes}${beat[2] ? `{${beat[2]}}` : ''}${written}${effects ? ` {${effects}}` : ''}`);
  }
  flush();
  // a short block on one line
  return `${out.join('\n').replace(
    /\{\s*\n([^{}]*?)\s*\}/g,
    (_, inner: string) =>
      `{${inner
        .split('\n')
        .map((l) => l.trim())
        .join(' ')}}`,
  )}\n`;
}
