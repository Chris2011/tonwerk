import type { Project, ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type ChordTrack = Extract<Project['tracks'][number], { kind: 'chords' }>;
type Line = ChordTrack['lines'][number];
type Theory = Pick<ServiceMap['theory'], 'parseChord'>;

/** Section directives and the heading they give when they bring no label of their own. */
const SECTIONS: Record<string, string> = { chorus: 'Chorus', verse: 'Verse', bridge: 'Bridge', grid: 'Grid', part: 'Part' };
/** Short forms of directives (ChordPro 6). */
const ALIASES: Record<string, string> = {
  t: 'title',
  st: 'subtitle',
  c: 'comment',
  ci: 'comment',
  cb: 'comment',
  comment_italic: 'comment',
  comment_box: 'comment',
  highlight: 'comment',
  soc: 'start_of_chorus',
  eoc: 'end_of_chorus',
  sov: 'start_of_verse',
  eov: 'end_of_verse',
  sob: 'start_of_bridge',
  eob: 'end_of_bridge',
  sot: 'start_of_tab',
  eot: 'end_of_tab',
  sog: 'start_of_grid',
  eog: 'end_of_grid',
};

/** "[C]Hello [G]world" → text "Hello world", chords at 0 and 6. */
function lyricsLine(raw: string): Line {
  const chords: Line['chords'] = [];
  let text = '';
  for (const part of raw.split(/(\[[^\]]*\])/)) {
    if (part.startsWith('[') && part.endsWith(']')) {
      chords.push({ at: text.length, chord: part.slice(1, -1).trim() });
    } else {
      text += part;
    }
  }
  return { type: text.trim() || chords.length ? 'lyrics' : 'empty', text: text.trimEnd(), chords };
}

/**
 * Reads a ChordPro file (own reader, no library): `[C]` chords inside the lyrics, `{title}`, `{artist}`/`{subtitle}`,
 * `{key}`, `{capo}`, `{tempo}`, sections (`{start_of_chorus: Refrain}` …) as headings, tab blocks as tab lines,
 * `{comment}` as comments; `#` lines and directives it does not know are skipped. Throws when there is no ChordPro in it.
 */
export function readChordPro(source: string, build: Build, theory: Theory, from: { importer: string; fileName?: string }): Project {
  const lines: Line[] = [];
  const meta: Record<string, string> = {};
  let inTab = false;
  let directives = 0;
  for (const raw of source.replace(/^﻿/, '').split(/\r?\n/)) {
    const directive = /^\s*\{\s*([a-z_]+)(?:[:\s]\s*(.*?))?\s*\}\s*$/i.exec(raw);
    if (directive) {
      directives++;
      const name = ALIASES[directive[1]!.toLowerCase()] ?? directive[1]!.toLowerCase();
      const value = directive[2]?.trim() ?? '';
      const section = /^start_of_(\w+)$/.exec(name)?.[1];
      if (name === 'start_of_tab') {
        inTab = true;
        if (value) {
          lines.push({ type: 'heading', text: value, chords: [] });
        }
      } else if (name === 'end_of_tab') {
        inTab = false;
      } else if (section) {
        lines.push({ type: 'heading', text: value || SECTIONS[section] || section, chords: [] });
      } else if (name === 'chorus') {
        // "sing the chorus again"
        lines.push({ type: 'heading', text: value || 'Chorus', chords: [] });
      } else if (name === 'comment') {
        lines.push({ type: 'comment', text: value, chords: [] });
      } else if (!name.startsWith('end_of_')) {
        meta[name] ??= value;
      }
    } else if (inTab) {
      lines.push({ type: 'tab', text: raw.trimEnd(), chords: [] });
    } else if (!raw.trimStart().startsWith('#')) {
      lines.push(lyricsLine(raw));
    }
  }
  if (!directives && !lines.some((l) => l.chords.length)) {
    throw new Error('no ChordPro directives or chords in it');
  }
  // no empty lines at the start or the end
  while (lines[0]?.type === 'empty') {
    lines.shift();
  }
  while (lines.at(-1)?.type === 'empty') {
    lines.pop();
  }

  const title = meta.title || from.fileName?.replace(/\.[^.]+$/, '') || 'Song';
  const project = build.newProject(title);
  project.meta.source = { importer: from.importer, fileName: from.fileName };
  const artist = meta.artist || meta.subtitle;
  if (artist) {
    project.artist = artist;
  }
  const key = meta.key ? theory.parseChord(meta.key) : undefined;
  if (key) {
    project.keyMap = [{ tick: 0, tonic: key.root, mode: /^(m(?!aj)|min)/.test(key.suffix) ? 'minor' : 'major' }];
  }
  const bpm = Number(meta.tempo);
  if (bpm >= 20 && bpm <= 400) {
    project.tempoMap = [{ tick: 0, bpm }];
  }
  const track = build.newTrack('chords', 'Chords') as ChordTrack;
  track.lines = lines;
  const capo = Number.parseInt(meta.capo ?? '', 10);
  if (capo > 0 && capo < 24) {
    track.capo = capo;
  }
  project.tracks = [track];
  return project;
}

/** "Hello world" with chords at 0 and 6 → "[C]Hello [G]world"; a chord past the end of the text pads it with spaces. */
function withChords({ text, chords }: Line): string {
  let out = text;
  for (const { at, chord } of [...chords].sort((a, b) => b.at - a.at)) {
    out = `${out.padEnd(at).slice(0, at)}[${chord}]${out.slice(at)}`;
  }
  return out;
}
const sectionOf = (heading: string) => (/^(chorus|refrain)/i.test(heading) ? 'chorus' : /^bridge/i.test(heading) ? 'bridge' : 'verse');
const KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Writes the song's first chord track as ChordPro – what `readChordPro` reads back. */
export function writeChordPro(project: Project): string {
  const track = project.tracks.find((t): t is ChordTrack => t.kind === 'chords');
  const out = [`{title: ${project.title}}`];
  if (project.artist) {
    out.push(`{artist: ${project.artist}}`);
  }
  const key = project.keyMap[0];
  if (key) {
    out.push(`{key: ${KEY_NAMES[key.tonic]}${key.mode === 'minor' ? 'm' : ''}}`);
  }
  if (track?.capo) {
    out.push(`{capo: ${track.capo}}`);
  }
  const bpm = project.tempoMap[0]?.bpm;
  if (bpm && bpm !== 120) {
    out.push(`{tempo: ${bpm}}`);
  }
  out.push('');
  let section: string | undefined;
  let tab = false;
  for (const line of track?.lines ?? []) {
    if (tab && line.type !== 'tab') {
      out.push('{end_of_tab}');
      tab = false;
    }
    if (line.type === 'heading') {
      if (section) {
        out.push(`{end_of_${section}}`);
      }
      section = sectionOf(line.text);
      out.push(`{start_of_${section}: ${line.text}}`);
    } else if (line.type === 'comment') {
      out.push(`{comment: ${line.text}}`);
    } else if (line.type === 'tab') {
      if (!tab) {
        out.push('{start_of_tab}');
        tab = true;
      }
      out.push(line.text);
    } else {
      out.push(withChords(line));
    }
  }
  if (tab) {
    out.push('{end_of_tab}');
  }
  if (section) {
    out.push(`{end_of_${section}}`);
  }
  return `${out.join('\n')}\n`;
}
