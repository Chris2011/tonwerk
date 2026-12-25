import type { model } from '@coderline/alphatab';

/** alphaTex is plain text; alphaTab's automatic detection only looks at binary and XML formats. */
const ALPHATEX = /\.(atex|alphatex)$/i;
const MUSICXML = /\.(musicxml|xml|mxl)$/i;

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
  const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(file.data), settings);
  if (MUSICXML.test(file.name) && score.subTitle) {
    // a song of a collection: alphaTab takes the collection (`work-title`) for its title
    [score.title, score.subTitle] = [score.subTitle, score.title];
  }
  if (MUSICXML.test(file.name) && score.artist) {
    // alphaTab takes the arranger for who wrote the music; the composer is in `artist`
    score.music = score.artist;
  }
  return score;
}
