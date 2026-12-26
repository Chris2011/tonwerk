import type { model } from '@coderline/alphatab';

/** alphaTex is plain text; alphaTab's automatic detection only looks at binary and XML formats. */
const ALPHATEX = /\.(atex|alphatex)$/i;
const MUSICXML = /\.(musicxml|xml|mxl)$/i;

/** Longer words above a note are a footnote of the page, not a direction to play by. */
const LONGEST_DIRECTION = 50;

/**
 * MusicXML without words that cannot be read above the staff: footnotes, and – where there are real chords – the second row
 * of them that Sibelius writes as words in its chord font, in which `¨` is a flat.
 * shortcut: not in packed files (.mxl), unpack them here when one turns up
 */
function readableWords(data: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(data);
  const text = String.fromCharCode(...bytes.subarray(0, 2)) === 'PK' ? '' : new TextDecoder().decode(bytes);
  const chords = text.includes('<harmony');
  const readable = text.replace(/<direction\b[^>]*>[\s\S]*?<\/direction>/g, (direction) => {
    const [, font, words] = /<words\b([^>]*)>([^<]*)/.exec(direction) ?? [];
    const drop = words !== undefined && (words.length > LONGEST_DIRECTION || (chords && /font-family="[^"]*Chords/.test(font!)));
    return drop ? '' : direction;
  });
  return readable === text ? bytes : new TextEncoder().encode(readable);
}

/**
 * Reads a song file with alphaTab: Guitar Pro 3–8, GPX, MusicXML and Capella by detection, alphaTex by its file
 * name. alphaTab is loaded here, on first use – not when the app starts (ADR-004). Throws when the file is broken.
 */
export async function readScore(file: { name: string; data: ArrayBuffer }): Promise<model.Score> {
  const alphaTab = await import('@coderline/alphatab');
  const settings = new alphaTab.Settings();
  if (ALPHATEX.test(file.name)) {
    const importer = new alphaTab.importer.AlphaTexImporter();
    importer.initFromString(new TextDecoder().decode(file.data), settings);
    return importer.readScore();
  }
  const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(
    MUSICXML.test(file.name) ? readableWords(file.data) : new Uint8Array(file.data),
    settings,
  );
  if (MUSICXML.test(file.name) && score.subTitle) {
    // a song of a collection: alphaTab takes the collection (`work-title`) for its title
    [score.title, score.subTitle] = [score.subTitle, score.title];
  }
  if (MUSICXML.test(file.name) && score.artist) {
    // alphaTab takes the arranger for who wrote the music; the composer is in `artist`
    score.music = score.artist;
  }
  if (MUSICXML.test(file.name)) {
    // “4 instead of 3” comes out as `C743`
    const chords = score.tracks.flatMap((track) => track.staves.flatMap((staff) => [...(staff.chords?.values() ?? [])]));
    chords.forEach((chord) => (chord.name = chord.name.replace(/43$/, 'sus4')));
  }
  return score;
}
