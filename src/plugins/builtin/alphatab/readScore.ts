import type { model } from '@coderline/alphatab';
import { unzip } from '@/plugin-api';

/** alphaTex is plain text; alphaTab's automatic detection only looks at binary and XML formats. */
const ALPHATEX = /\.(atex|alphatex)$/i;
const MUSICXML = /\.(musicxml|xml|mxl)$/i;

/** Longer words above a note are a footnote of the page, not a direction to play by. */
const LONGEST_DIRECTION = 50;

/** The score of a packed MusicXML file (.mxl), which its container names; a plain one as it is; none: undefined. */
async function unpacked(data: ArrayBuffer): Promise<string | undefined> {
  if (new TextDecoder().decode(data.slice(0, 2)) !== 'PK') {
    return new TextDecoder().decode(data);
  }
  const files = await unzip(new Blob([data]));
  const container = await (await files.get('META-INF/container.xml')?.())?.text();
  const name = /<rootfile\b[^>]*full-path="([^"]+)"/.exec(container ?? '')?.[1] ?? '';
  return (await files.get(name)?.())?.text();
}

const step = (bass: string, name: string) => new RegExp(`<bass-${name}\\b[^>]*>\\s*([^<\\s]+)`).exec(bass)?.[1];

/**
 * MusicXML as alphaTab reads all of it: a syllable that goes on ends with a hyphen, and a chord's bass note is written as
 * a last degree ("/G") – it drops both otherwise. Without words that cannot be read above the staff: footnotes, and –
 * where there are real chords – the second row of them that Sibelius writes as words in its chord font, in which `¨`
 * is a flat.
 */
async function readableXml(data: ArrayBuffer): Promise<Uint8Array> {
  const text = await unpacked(data);
  if (text === undefined) {
    return new Uint8Array(data);
  }
  const chords = text.includes('<harmony');
  const readable = text
    .replace(/<lyric\b[^>]*>[\s\S]*?<\/lyric>/g, (lyric) =>
      /<syllabic>\s*(begin|middle)\s*</.test(lyric) ? lyric.replace(/-?\s*<\/text>(?![\s\S]*<\/text>)/, '-</text>') : lyric,
    )
    .replace(/(<harmony\b[^>]*>[\s\S]*?)<\/harmony>/g, (harmony, start: string) => {
      const bass = /<bass>[\s\S]*?<\/bass>/.exec(harmony)?.[0] ?? '';
      const note = step(bass, 'step');
      const alter = Number(step(bass, 'alter') ?? 0);
      const name = `/${note}${(alter < 0 ? 'b' : '#').repeat(Math.abs(alter))}`;
      return note ? `${start}<degree><degree-value>${name}</degree-value></degree></harmony>` : harmony;
    })
    .replace(/<direction\b[^>]*>[\s\S]*?<\/direction>/g, (direction) => {
      const [, font, words] = /<words\b([^>]*)>([^<]*)/.exec(direction) ?? [];
      const drop = words !== undefined && (words.length > LONGEST_DIRECTION || (chords && /font-family="[^"]*Chords/.test(font!)));
      return drop ? '' : direction;
    });
  // unchanged, it goes on as it came: a file in UTF-16 is no text here, but alphaTab reads it
  return readable === text ? new Uint8Array(data) : new TextEncoder().encode(readable);
}

/**
 * “Let ring throughout”, a setting of a whole track in Guitar Pro 7 and 8, which alphaTab does not read: it goes on every
 * note. shortcut: not for Guitar Pro 6, whose container only alphaTab opens.
 */
async function letRing(score: model.Score, data: ArrayBuffer): Promise<void> {
  if (new TextDecoder().decode(data.slice(0, 2)) !== 'PK') {
    return;
  }
  const gpif = (await (await (await unzip(new Blob([data]))).get('Content/score.gpif')?.())?.text()) ?? '';
  const order = /<MasterTrack>[\s\S]*?<Tracks>([^<]*)</.exec(gpif)?.[1]?.trim().split(/\s+/) ?? [];
  for (const [, id, track] of gpif.matchAll(/<Track id="([^"]*)">([\s\S]*?)<\/Track>/g)) {
    if (track!.includes('<LetRingThroughout')) {
      const beats = score.tracks[order.indexOf(id!)]?.staves.flatMap((s) => s.bars.flatMap((b) => b.voices.flatMap((v) => v.beats))) ?? [];
      for (const beat of beats.filter((b) => b.notes.length)) {
        beat.isLetRing = true;
        beat.notes.forEach((note) => (note.isLetRing = true));
      }
    }
  }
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
    MUSICXML.test(file.name) ? await readableXml(file.data) : new Uint8Array(file.data),
    settings,
  );
  if (/\.gp$/i.test(file.name)) {
    await letRing(score, file.data);
  }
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
    chords.forEach((chord) => (chord.name = chord.name.replace(/43(?=\/|$)/, 'sus4')));
  }
  return score;
}
