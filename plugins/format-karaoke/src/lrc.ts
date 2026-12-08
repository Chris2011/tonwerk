import { PPQ, type Lyric, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;

/** "[01:02.50]" – minutes and seconds; a line may have several (a chorus sung again). */
const STAMP = /\[(\d+):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
/** "<01:02.50>" before a word: the words' own times (enhanced LRC). */
const WORD = /<(\d+):(\d{1,2}(?:[.:]\d{1,3})?)>/;
/** Splits a line at its word times, keeping them. */
const AT_WORDS = /(<\d+:\d{1,2}(?:[.:]\d{1,3})?>)/;
const TAG = /^\[([a-z]+):(.*)\]$/i;
const seconds = (min: string, sec: string) => Number(min) * 60 + Number(sec.replace(':', '.'));
/** The song keeps the new project's 120 BPM: a second is two quarters. */
const tickOf = (s: number) => Math.round(Math.max(0, s) * 2 * PPQ);

/**
 * Reads LRC lyrics (`.lrc`): lines with their times, words with their own times where the file has them, title and
 * artist (`[ti:]`, `[ar:]`) and `[offset:]`. A song of words only: one track "Lyrics" without notes – the melody is not
 * in the file. Throws when no line has a time.
 */
export function readLrc(text: string, build: Build, source: { importer: string; fileName?: string }): Project {
  const tags: Record<string, string> = {};
  const lines: { at: number; text: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const tag = TAG.exec(line);
    if (tag) {
      tags[tag[1]!.toLowerCase()] = tag[2]!.trim();
      continue;
    }
    const times = [...line.matchAll(STAMP)].map((m) => seconds(m[1]!, m[2]!));
    const words = line.replace(STAMP, '');
    if (times.length && words.replace(new RegExp(WORD, 'g'), '').trim()) {
      lines.push(...times.map((at) => ({ at, text: words })));
    }
  }
  if (!lines.length) {
    throw new Error('no timed lyrics');
  }
  // a positive offset shows the words earlier
  const offset = (Number(tags.offset) || 0) / 1000;
  const lyrics: Lyric[] = lines
    .sort((a, b) => a.at - b.at)
    .flatMap(({ at, text: words }) => {
      // "<00:01.00>Hel<00:01.40>lo" → the parts after each word time; the part before the first takes the line's
      const syllables: Lyric[] = [];
      let time = at;
      for (const part of words.split(AT_WORDS)) {
        const stamp = WORD.exec(part);
        if (stamp) {
          time = seconds(stamp[1]!, stamp[2]!);
        } else if (part.trim()) {
          syllables.push({ tick: tickOf(time - offset), text: syllables.length ? part : part.trimStart() });
        }
      }
      return syllables.map((s, i) => (i === 0 ? { ...s, line: true } : s));
    });

  const project = build.newProject(tags.ti || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  if (tags.ar) {
    project.artist = tags.ar;
  }
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tracks = [{ ...(build.newTrack('instrument', 'Lyrics') as InstrumentTrack), lyrics }];
  return project;
}
