import type { Project, ServiceMap } from '@/plugin-api';

type Build = Pick<ServiceMap['formats'], 'newProject' | 'newTrack'>;
type ChordTrack = Extract<Project['tracks'][number], { kind: 'chords' }>;
type Line = ChordTrack['lines'][number];
type Theory = Pick<ServiceMap['theory'], 'isChord'>;

/** "[Verse 1]", "Chorus:", "(Bridge)", "Strophe 2" – a section name alone on its line. */
const HEADING =
  /^\s*[[(]?\s*((?:intro|verse|pre-?chorus|chorus|refrain|bridge|solo|interlude|instrumental|outro|coda|ending|hook|strophe|zwischenspiel)\b[^\])]*?)\s*[\])]?\s*:?\s*$/i;
/** "e|--3--|", "B|-1-----", "D |--2--" – one string of an ASCII tab. */
const TAB = /^\s*[A-Ga-g][#b]?\s*\|.*-.*-.*-/;
/** "Capo 2", "Capo: 3rd fret". */
const CAPO = /^\s*capo\s*[:-]?\s*(\d{1,2})/i;
/** What may stand between the chords of a chord line: bars, repeats, "N.C.". */
const FILLER = /^(\|+|-+|\/|%|n\.?c\.?|\(?x\d+\)?|\d+x)$/i;

/** The chords of a line with their columns – or undefined when the line holds anything but chords. */
function chordsOf(raw: string, theory: Theory): Line['chords'] | undefined {
  const chords: Line['chords'] = [];
  for (const { 0: token, index } of raw.matchAll(/\S+/g)) {
    if (theory.isChord(token)) {
      chords.push({ at: index, chord: token });
    } else if (!FILLER.test(token)) {
      return undefined;
    }
  }
  return chords.length ? chords : undefined;
}

/** "Song – Artist" or "Song by Artist" in the first line, set apart by an empty line. */
function titleLine(lines: readonly string[]): { title: string; artist?: string } | undefined {
  const first = lines[0]?.trim();
  if (!first || first.length > 80 || lines[1]?.trim() !== '') {
    return undefined;
  }
  const [title, artist] = first.split(/\s+(?:[-–—]|by)\s+/i, 2);
  return { title: title!, ...(artist ? { artist } : {}) };
}

/**
 * Reads a text tab as people write and paste them (own heuristics, no library): a line of only chords stands over the
 * lyrics it belongs to (chords keep their columns), `e|--3--|` lines are tab, "[Chorus]" or "Verse 1:" are headings,
 * "Capo 2" sets the capo. The first line, set apart, is the title ("Song – Artist"). Throws when there are neither
 * chords nor tabs in it.
 */
export function readTextTab(source: string, build: Build, theory: Theory, from: { importer: string; fileName?: string }): Project {
  // shortcut: tab characters count as one column; expand them when pasted sheets with tabs turn up misaligned
  let raw = source
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .map((l) => l.trimEnd());
  while (raw[0] === '') {
    raw.shift();
  }
  const plain = raw[0] !== undefined && !chordsOf(raw[0], theory) && !HEADING.test(raw[0]) && !TAB.test(raw[0]) && !CAPO.test(raw[0]);
  const head = plain ? titleLine(raw) : undefined;
  if (head) {
    raw = raw.slice(1);
  }
  const lines: Line[] = [];
  let capo: number | undefined;
  for (let i = 0; i < raw.length; i++) {
    const text = raw[i]!;
    const chords = chordsOf(text, theory);
    const capoLine = CAPO.exec(text);
    if (chords) {
      // a chord line over a line of lyrics: one line with the chords at their columns
      const next = raw[i + 1];
      const lyrics = next?.trim() && !chordsOf(next, theory) && !TAB.test(next) && !HEADING.test(next) && !CAPO.test(next);
      lines.push({ type: 'lyrics', text: lyrics ? next : '', chords });
      i += lyrics ? 1 : 0;
    } else if (TAB.test(text)) {
      lines.push({ type: 'tab', text, chords: [] });
    } else if (HEADING.test(text)) {
      lines.push({
        type: 'heading',
        text: HEADING.exec(text)![1]!,
        chords: [],
      });
    } else if (capoLine) {
      capo = Number(capoLine[1]);
    } else {
      lines.push({ type: text.trim() ? 'lyrics' : 'empty', text, chords: [] });
    }
  }
  if (!lines.some((l) => l.chords.length || l.type === 'tab')) {
    throw new Error('no chords or tabs in it');
  }
  while (lines[0]?.type === 'empty') {
    lines.shift();
  }
  while (lines.at(-1)?.type === 'empty') {
    lines.pop();
  }

  const project = build.newProject(head?.title ?? from.fileName?.replace(/\.[^.]+$/, '') ?? 'Song');
  project.meta.source = { importer: from.importer, fileName: from.fileName };
  if (head?.artist) {
    project.artist = head.artist;
  }
  const track = build.newTrack('chords', 'Chords') as ChordTrack;
  track.lines = lines;
  if (capo && capo < 24) {
    track.capo = capo;
  }
  project.tracks = [track];
  return project;
}

/** A line's chords as a line of their own, each at its column (at least one space apart). */
function chordLine(chords: Line['chords']): string {
  let out = '';
  for (const { at, chord } of chords) {
    out = `${out.padEnd(at)}${out && out.length >= at ? ' ' : ''}${chord}`;
  }
  return out;
}

/** Writes the song's first chord track as a text tab – chords over lyrics – which `readTextTab` reads back. */
export function writeTextTab(project: Project): string {
  const track = project.tracks.find((t): t is ChordTrack => t.kind === 'chords');
  const out = [project.artist ? `${project.title} – ${project.artist}` : project.title, ''];
  if (track?.capo) {
    out.push(`Capo ${track.capo}`, '');
  }
  for (const line of track?.lines ?? []) {
    if (line.type === 'heading') {
      out.push(`[${line.text}]`);
    } else {
      if (line.chords.length) {
        out.push(chordLine(line.chords));
      }
      if (line.text || !line.chords.length) {
        out.push(line.text);
      }
    }
  }
  return `${out.join('\n')}\n`;
}
