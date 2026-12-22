import { readFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readMei } from '../../plugins/format-mei/src/readMei';
import { writeMei } from '../../plugins/format-mei/src/writeMei';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

// happy-dom 21 refuses attribute names with a dot (`meter.count`), which XML allows and every browser reads: in this
// file they are parsed, and asked for, under another name. The browser tests read a MEI file with the real parser.
const undotted = (name: string) => name.replace(/\./g, '_dot_');
beforeAll(() => {
  const Parser = globalThis.DOMParser;
  vi.stubGlobal(
    'DOMParser',
    class {
      parseFromString(text: string, type: DOMParserSupportedType) {
        return new Parser().parseFromString(
          text.replace(/<[a-zA-Z][^>]*>/g, (tag) => tag.replace(/([\w:]+(?:\.[\w]+)+)(?==")/g, undotted)),
          type,
        );
      }
    },
  );
  for (const method of ['getAttribute', 'hasAttribute'] as const) {
    const real = Element.prototype[method] as (name: string) => never;
    vi.spyOn(Element.prototype, method).mockImplementation(function (this: Element, name: string) {
      return real.call(this, undotted(name));
    });
  }
});
afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// band.mei and riff.mei: MuseScore 4.5 wrote them from our own band.mscz and riff.mscz.
const build = { newProject: createProject, newTrack: createTrack };
const read = (text: string) => readMei(text, build, { importer: 'format-mei', fileName: 'x.mei' });
const fixture = (name: string) => read(readFileSync(`test/fixtures/mei/${name}.mei`, 'utf8'));
const band = () => {
  const data = readFileSync('test/fixtures/musescore/band.mscz');
  return readMuseScore(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, build, { importer: 'x' });
};
/** What a song is, without the ids every read makes anew. */
const shape = (p: Project) => ({
  title: p.title,
  artist: p.artist,
  tempoMap: p.tempoMap,
  meterMap: p.meterMap,
  keyMap: p.keyMap,
  chords: p.chords,
  tracks: p.tracks.map((t) =>
    t.kind === 'instrument'
      ? {
          name: t.name,
          instrument: t.instrument,
          lyrics: t.lyrics,
          notes: t.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch])),
        }
      : t.kind,
  ),
});
/** One staff in 4/4 with this inside its layer. */
const layer = (inside: string, marks = '', staffDef = '') =>
  read(
    `<mei xmlns="http://www.music-encoding.org/ns/mei"><music><body><mdiv><score><scoreDef meter.count="4" meter.unit="4"><staffGrp><staffDef n="1" ${staffDef}/></staffGrp></scoreDef><section><measure n="1"><staff n="1"><layer n="1">${inside}</layer></staff>${marks}</measure></section></score></mdiv></body></music></mei>`,
  );
const notes = (p: Project) => shape(p).tracks.flatMap((t) => (typeof t === 'object' ? t.notes : []));

describe('MEI files', () => {
  it('a band MuseScore wrote as MEI is the band it was written from', async () => {
    expect(shape(fixture('band'))).toEqual(shape(await band()));
  });

  it('a guitar in the octave clef keeps its sounding pitches', () => {
    expect(notes(fixture('riff')).map((n) => n[2])).toEqual([40, 43, 45, 45, 48, 50, 40, 47, 52, 40]);
  });

  it('written and read again, the band is the same', async () => {
    const original = await band();
    expect(shape(read(writeMei(projectToScore(alphaTab, original))))).toEqual(shape(original));
  });

  it('keeps a change of meter and key', () => {
    const project = createProject('Changes');
    project.meterMap = [
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 1, numerator: 3, denominator: 8 },
    ];
    project.keyMap = [
      { tick: 0, tonic: 9, mode: 'minor' },
      { tick: 3840, tonic: 3, mode: 'major' },
    ];
    const flute = createTrack('instrument', 'Flute') as Extract<Project['tracks'][number], { kind: 'instrument' }>;
    const note = (tick: number, durationTicks: number, pitch: number) => ({ tick, durationTicks, pitch, velocity: 80 });
    project.tracks = [
      { ...flute, clips: [{ id: 'c', startTick: 0, lengthTicks: 5280, notes: [note(0, 3840, 69), note(3840, 1440, 70)] }] },
    ];
    const again = read(writeMei(projectToScore(alphaTab, project)));
    expect([again.meterMap, again.keyMap, notes(again)]).toEqual([
      project.meterMap,
      project.keyMap,
      [
        [0, 3840, 69],
        [3840, 1440, 70],
      ],
    ]);
  });

  it('tuplets, dots, accidentals, grace notes, ties by attribute, a transposing staff', () => {
    const tune = layer(
      '<tuplet num="3" numbase="2"><note dur="8" pname="c" oct="4"/><note dur="8" pname="d" oct="4"/><note dur="8" pname="e" oct="4"/></tuplet>' +
        '<note grace="acc" dur="8" pname="a" oct="5"/>' +
        '<note dur="4" dots="1" pname="f" oct="4" accid="s"/><note dur="8" pname="g" oct="4" tie="i"/><note dur="4" pname="g" oct="4" tie="t"/>',
      '',
      'trans.semi="-2"',
    );
    expect(notes(tune)).toEqual([
      [0, 320, 58],
      [320, 320, 60],
      [640, 320, 62],
      [960, 1440, 64],
      [2400, 1440, 65],
    ]);
  });

  it('a tempo by its metronome mark; a minor key', () => {
    const tune = layer('<mRest/>', '<tempo tstamp="1" mm="60" mm.unit="2"/>', 'keysig="1f" key.mode="minor"');
    expect(tune.tempoMap).toEqual([{ tick: 0, bpm: 120 }]);
    expect(tune.keyMap).toEqual([{ tick: 0, tonic: 2, mode: 'minor' }]);
  });

  it('what is no MEI is an error', () => {
    expect(() => read('<html/>')).toThrow('not an MEI file');
    expect(() => read('hello')).toThrow('not an MEI file');
  });
});
