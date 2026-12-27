import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { startFormats } from '@/formats/startFormats';
import type { ServiceMap } from '@/plugin-api';
import { builtinPlugins } from '@/plugins';
import type { Project } from '@/project/types';
import { theory } from '@/theory/startTheory';
import { withDottedAttributes } from '../fixtures/dottedAttributes';

/**
 * Acceptance of the format breadth (MASTERPLAN 8, P8): every song format a plugin registers opens a file of ours, every
 * writer's copy gives the same song again, and `docs/formats.md` says so. A new format without them fails here.
 */

/** The file each reader opens. */
const FILES: Record<string, string> = {
  abc: 'abc/morning.abc',
  'abc-text': 'abc/morning.abc',
  alphatex: 'alphatex/riff.atex',
  capella: 'capella/morning.capx',
  chordpro: 'chordpro/lantern.cho',
  'guitar-pro': 'guitarpro/riff.gp',
  lilypond: 'lilypond/band.ly',
  'lilypond-text': 'lilypond/band.ly',
  lmms: 'lmms/band.mmp',
  lrc: 'karaoke/morning.lrc',
  mei: 'mei/band.mei',
  midi: 'midi/riff.mid',
  musescore: 'musescore/band.mscz',
  musicxml: 'musicxml/melody.musicxml',
  powertab: 'powertab/riff.ptb',
  soundcraft: 'soundcraft/band.scraft',
  texttab: 'texttab/lantern.txt',
  tuxguitar: 'tuxguitar/riff.tg',
  ultrastar: 'karaoke/duet.txt',
};
/** Writers without a reader of the same id: the file they save. */
const SAVES: Record<string, string> = { 'guitar-pro-5': 'guitarpro/riff.gp5', 'guitar-pro-6': 'guitarpro/riff.gpx' };

withDottedAttributes();

const formats = startFormats();
/** Which plugin registered which format. */
const pluginOf = new Map<string, string>();
const services: Partial<ServiceMap> = { theory };
const plugins = builtinPlugins.filter(
  // the two left out read sound, not songs of notes
  ({ manifest: { id } }) => id === 'alphatab' || (id.startsWith('format-') && !['format-ffmpeg', 'format-audacity'].includes(id)),
);
for (const plugin of plugins) {
  await plugin.activate({
    i18n: { registerMessages: () => {} },
    glossary: { registerTerm: () => {} },
    help: { registerFaq: () => {} },
    services: {
      get: (id: keyof ServiceMap) =>
        id === 'formats'
          ? {
              ...formats,
              register: (format: Parameters<typeof formats.register>[0]) => {
                pluginOf.set(format.id, plugin.manifest.id);
                return formats.register(format);
              },
            }
          : services[id],
      provide: (id: keyof ServiceMap, impl: never) => Object.assign(services, { [id]: impl }),
    },
  } as never);
}
const readers = formats.list().filter((f) => f.read);
const writers = formats.list().filter((f) => f.write);

const open = (path: string) => {
  const bytes = readFileSync(`test/fixtures/${path}`);
  return formats.read({ name: path.split('/').pop()!, type: '', data: new Uint8Array(bytes).buffer });
};

/** What makes a song: title, tempo, the pitches of every part in order, its chords, words and the lines of a chord sheet. */
const songOf = (project: Project) => ({
  title: project.title,
  bpm: project.tempoMap[0]!.bpm,
  parts: project.tracks
    .map((track) => {
      if (track.kind === 'tab') {
        return track.measures.flatMap((m) =>
          m.beats.map((beat) => beat.notes.map((n) => track.tuning[n.string]! + n.fret).sort((a, b) => a - b)),
        );
      }
      return track.kind === 'instrument' ? track.clips.flatMap((c) => c.notes.map((n) => n.pitch)) : [];
    })
    .map((pitches) => pitches.flat()),
  chords: project.chords?.map((c) => c.chord),
  // joined: where two syllables fall on one sixteenth, a writer puts them on one note
  words: project.tracks.flatMap((t) => (t.kind === 'instrument' ? (t.lyrics ?? []).map((l) => l.text) : [])).join(''),
  sheet: project.tracks.flatMap((t) => (t.kind === 'chords' ? t.lines.map((l) => [l.text, l.chords]) : [])),
});

describe('format breadth', () => {
  it('every registered format has a file here', () => {
    expect([...readers.map((f) => f.id)].sort()).toEqual(Object.keys(FILES).sort());
    expect(writers.map((f) => f.id).filter((id) => !(id in FILES))).toEqual(Object.keys(SAVES));
  });

  it.each(readers.map((f) => f.id))('%s: its file opens as a song', async (id) => {
    const project = await open(FILES[id]!);
    expect(project.meta?.source?.importer).toBe(pluginOf.get(id));
    const song = songOf(project);
    expect(song.parts.flat().length + song.sheet.length + song.words.length).toBeGreaterThan(3);
  });

  it.each(writers.map((f) => f.id))('%s: what it saves is the same song when opened again', async (id) => {
    const path = FILES[id] ?? SAVES[id]!;
    const project = await open(path);
    const { data, extension } = await formats.write(project, id);
    const again = await formats.read({
      name: path
        .split('/')
        .pop()!
        .replace(/[^.]+$/, extension),
      type: '',
      data: await data.arrayBuffer(),
    });
    expect(songOf(again)).toEqual(songOf(project));
  });
});

describe('docs/formats.md', () => {
  /** The cells of each row: format, extensions, opens, saves, plugin, tested with. */
  const rows = readFileSync('docs/formats.md', 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .map((line) => line.split('|').map((cell) => cell.trim()));
  const rowsOf = (id: string) => rows.filter((cells) => cells[5]?.includes(`\`${pluginOf.get(id)}\``));

  it.each(readers.map((f) => f.id))('%s: named with every extension as opened', (id) => {
    const text = rowsOf(id)
      .filter((cells) => cells[3]!.startsWith('✅'))
      .map((cells) => cells[2])
      .join(' ');
    const named = [...text.matchAll(/\.([a-z0-9]+)/g)].map((m) => m[1]);
    expect(named).toEqual(expect.arrayContaining(formats.list().find((f) => f.id === id)!.extensions));
  });

  it('says “saves” for the plugins that write, and for no other', () => {
    const saying = new Set(
      formats
        .list()
        .filter((f) => rowsOf(f.id).some((cells) => cells[4] !== '–'))
        .map((f) => pluginOf.get(f.id)),
    );
    expect([...saying].sort()).toEqual([...new Set(writers.map((f) => pluginOf.get(f.id)))].sort());
  });

  it('names test files that exist', () => {
    const folders = readdirSync('test/fixtures');
    const named = rows.flatMap((cells) => [...(cells[6] ?? '').matchAll(/test\/fixtures\/([a-z]+)\//g)].map((m) => m[1]!));
    expect(named.filter((folder) => !folders.includes(folder))).toEqual([]);
  });
});
