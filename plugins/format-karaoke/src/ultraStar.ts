import { PPQ, type Lyric, type Project, type ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type InstrumentTrack = Extract<Project['tracks'][number], { kind: 'instrument' }>;
type Note = InstrumentTrack['clips'][number]['notes'][number];

/** ": 12 4 5 Hel" – kind, start beat, length in beats, pitch, syllable (after one space; a second one is the word gap). */
const NOTE = /^([:*FRG])\s+(-?\d+)\s+(\d+)\s+(-?\d+) ?(.*)$/;
/** Pitch 0 is middle C. */
const MIDDLE_C = 60;
/** General MIDI "Voice Oohs", counted from 0: what the melody sounds like as a backing. */
const VOICE = 53;
const number = (value = '') => Number(value.replace(',', '.'));

/** Text files may be UTF-8 or, from older editors, Windows-1252. */
export const decode = (data: ArrayBuffer): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return new TextDecoder('windows-1252').decode(data);
  }
};

/** Whether a `.txt` is an UltraStar song (and no text tab): a `#TITLE:` header and note lines. */
export const isUltraStar = (text: string): boolean => /^#TITLE:/im.test(text) && /^[:*F]\s+-?\d+\s+\d+\s+-?\d+/m.test(text);

/**
 * Reads an UltraStar song (`.txt`): its notes with pitch and syllable, line breaks, title and artist, tempo (`#BPM`,
 * a beat is a quarter of it) and start (`#GAP`, ms), `#RELATIVE` beats, duets (`P1`/`P2`, a track per singer).
 * Freestyle and rap syllables are words without a pitch. Throws without `#BPM` or notes. shortcut: golden notes are
 * plain notes and the song's audio (`#MP3`) is not loaded – add them with scoring in `play-vocals`.
 */
export function readUltraStar(text: string, build: Build, source: { importer: string; fileName?: string }): Project {
  const tags: Record<string, string> = {};
  const singers = new Map<number, { notes: Note[]; lyrics: Lyric[] }>();
  let singer = singers.set(1, { notes: [], lyrics: [] }).get(1)!;
  let line = true;
  let offset = 0;
  const lines = text.split(/\r?\n/);
  const bpm = number(
    lines
      .find((l) => /^#BPM:/i.test(l))
      ?.slice(5)
      .trim(),
  );
  if (!(bpm > 0)) {
    throw new Error('no #BPM');
  }
  const relative = lines.some((l) => /^#RELATIVE:\s*yes/i.test(l));
  // a beat is a sixteenth at the song's tempo; the gap is in milliseconds
  const gap =
    (number(
      lines
        .find((l) => /^#GAP:/i.test(l))
        ?.slice(5)
        .trim(),
    ) /
      1000) *
    (bpm / 60) *
    PPQ;
  const tickOf = (beat: number) => Math.round(gap + ((offset + beat) * PPQ) / 4);

  for (const raw of lines) {
    const l = raw.replace(/\s+$/, '');
    const tag = /^#([A-Z0-9]+):(.*)$/i.exec(l);
    const note = NOTE.exec(l);
    const duet = /^P\s*(\d)$/i.exec(l);
    if (tag) {
      tags[tag[1]!.toUpperCase()] = tag[2]!.trim();
    } else if (duet) {
      const n = Number(duet[1]);
      singer = singers.get(n) ?? singers.set(n, { notes: [], lyrics: [] }).get(n)!;
      line = true;
    } else if (note) {
      const [, kind, start, length, pitch, syllable = ''] = note;
      const tick = tickOf(Number(start));
      if (kind === ':' || kind === '*') {
        const end = tickOf(Number(start) + Number(length));
        singer.notes.push({ tick, durationTicks: Math.max(1, end - tick), pitch: MIDDLE_C + Number(pitch), velocity: 100 });
      }
      // "~" holds the last syllable over another note: no new word
      const words = syllable.replace(/^~/, '');
      if (words.trim()) {
        singer.lyrics.push({ tick, text: line ? words.trimStart() : words, ...(line ? { line: true } : {}) });
        line = false;
      }
    } else if (l.startsWith('-')) {
      const [at, next] = l.slice(1).trim().split(/\s+/).map(Number);
      if (relative) {
        offset += next ?? at ?? 0;
      }
      line = true;
    } else if (l === 'E') {
      break;
    }
  }
  const parts = [...singers].filter(([, s]) => s.notes.length || s.lyrics.length);
  if (!parts.some(([, s]) => s.notes.length)) {
    throw new Error('no notes');
  }

  const project = build.newProject(tags.TITLE || source.fileName?.replace(/\.[^.]+$/, '') || 'Song');
  if (tags.ARTIST) {
    project.artist = tags.ARTIST;
  }
  project.meta.source = { importer: source.importer, fileName: source.fileName };
  project.tempoMap = [{ tick: 0, bpm }];
  const end = Math.max(...parts.flatMap(([, s]) => s.notes.map((n) => n.tick + n.durationTicks)));
  project.tracks = parts.map(([n, { notes, lyrics }], index) => {
    const name = parts.length > 1 ? tags[`DUETSINGERP${n}`] || tags[`P${n}`] || `Voice ${n}` : 'Voice';
    return {
      ...(build.newTrack('instrument', name, index) as InstrumentTrack),
      instrument: { gmProgram: VOICE },
      clips: [{ id: crypto.randomUUID(), startTick: 0, lengthTicks: end, notes }],
      lyrics,
    };
  });
  return project;
}
