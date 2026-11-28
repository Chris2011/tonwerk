import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { startFormats } from '@/formats/startFormats';
import type { Plugin, ServiceMap } from '@/plugin-api';
import { alphaTabPlugin } from '@/plugins/builtin/alphatab';
import { alphaTexPlugin } from '@/plugins/builtin/format-alphatex';
import { guitarProPlugin } from '@/plugins/builtin/format-guitarpro';
import { midiFormatPlugin } from '@/plugins/builtin/format-midi';
import { musicXmlPlugin } from '@/plugins/builtin/format-musicxml';

/** Just the part of the plugin context the format plugins use. */
function activate(plugins: Plugin[]) {
  const services: Partial<ServiceMap> = { formats: startFormats() };
  const ctx = {
    i18n: { registerMessages: () => {} },
    glossary: { registerTerm: () => {} },
    services: {
      get: (id: keyof ServiceMap) => services[id],
      provide: (id: keyof ServiceMap, impl: never) => Object.assign(services, { [id]: impl }),
    },
  };
  plugins.forEach((plugin) => plugin.activate(ctx as never));
  return services.formats!;
}

const fixture = (path: string) => {
  const bytes = readFileSync(`test/fixtures/${path}`);
  return { name: path.split('/').pop()!, type: '', data: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
};

describe('format plugins', () => {
  const formats = activate([alphaTabPlugin, guitarProPlugin, musicXmlPlugin, alphaTexPlugin, midiFormatPlugin]);

  it('open the files they know, by extension', () => {
    expect(formats.accept()).toBe('.gp3,.gp4,.gp5,.gpx,.gp,.musicxml,.xml,.mxl,.atex,.alphatex,.mid,.midi,.smf,.kar');
  });

  /** The riff of `alphatex/riff.atex`, wherever it was written down. */
  async function expectRiff(path: string, importer: string) {
    const project = await formats.read(fixture(path));
    expect(project).toMatchObject({
      title: 'Fixture Riff',
      artist: 'Tonwerk',
      tempoMap: [{ tick: 0, bpm: 96 }],
      meta: { source: { importer } },
    });
    const [guitar] = project.tracks;
    expect(guitar).toMatchObject({ kind: 'tab', tuning: [40, 45, 50, 55, 59, 64] });
    const beats = guitar!.kind === 'tab' ? guitar.measures.flatMap((m) => m.beats) : [];
    expect(beats.map((b) => b.notes.map((n) => `${n.string}:${n.fret}`).join(' '))).toEqual([
      '0:0',
      '0:3',
      '0:5',
      '1:0',
      '1:3',
      '1:5',
      '0:0 1:2 2:2',
      '',
      '0:0',
    ]);
  }

  it.each([
    ['alphatex/riff.atex', 'format-alphatex'],
    ['guitarpro/riff.gp', 'format-guitarpro'],
  ])('%s: the same riff as a tab track', expectRiff);

  // Guitar Pro 5 and 6, written by our own writers in scripts/make-format-fixtures.mjs.
  it.each(['guitarpro/riff.gp5', 'guitarpro/riff.gpx'])('%s: the same riff', (path) => expectRiff(path, 'format-guitarpro'));

  it('musicxml/melody.musicxml: a flute as an instrument track', async () => {
    const project = await formats.read(fixture('musicxml/melody.musicxml'));
    expect(project).toMatchObject({ title: 'Fixture Melody', tempoMap: [{ tick: 0, bpm: 80 }] });
    const [flute] = project.tracks;
    expect(flute).toMatchObject({ kind: 'instrument', name: 'Flute', instrument: { gmProgram: 73 } });
    const notes = flute!.kind === 'instrument' ? flute.clips[0]!.notes : [];
    expect(notes.map((n) => n.pitch)).toEqual([67, 69, 71, 72]);
  });

  it('midi/riff.mid (the riff exported by alphaTab): the notes in ticks, with tempo and guitar sound', async () => {
    const project = await formats.read(fixture('midi/riff.mid'));
    expect(project).toMatchObject({
      title: 'riff',
      tempoMap: [{ tick: 0, bpm: 96 }],
      meterMap: [{ bar: 0, numerator: 4, denominator: 4 }],
    });
    expect(project.tracks).toHaveLength(1);
    const [guitar] = project.tracks;
    expect(guitar).toMatchObject({ kind: 'instrument', instrument: { gmProgram: 25 } });
    const notes = guitar!.kind === 'instrument' ? guitar.clips[0]!.notes : [];
    expect(notes.map((n) => [n.tick, n.pitch])).toEqual([
      [0, 40],
      [480, 43],
      [960, 45],
      [1920, 45],
      [2400, 48],
      [2880, 50],
      [3840, 40],
      [3840, 47],
      [3840, 52],
      [6720, 40],
    ]);
  });

  it('a broken file is an error value, not a crash', async () => {
    await expect(formats.read({ name: 'junk.gp5', type: '', data: new Uint8Array([1, 2, 3]).buffer })).rejects.toMatchObject({
      code: 'format.broken',
    });
  });
});
