import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import * as alphaTab from '@coderline/alphatab';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { writeMscx, writeMscz } from '@/plugins/builtin/format-musescore/writeMuseScore';
import { writeMusicXml } from '@/plugins/builtin/alphatab/writeMusicXml';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

// Self-made: MuseScore 4.5 turned our own riff.gp5 and a MusicXML file Tonwerk wrote into these scores.
const build = { newProject: createProject, newTrack: createTrack };
const bytes = (path: string) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};
const read = (name: string) =>
  readMuseScore(bytes(`test/fixtures/musescore/${name}`), build, { importer: 'format-musescore', fileName: name });
const notesOf = (track: Project['tracks'][number] | undefined) =>
  track?.kind === 'instrument' ? track.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch])) : [];

describe('MuseScore files', () => {
  it('a tab from Guitar Pro: the same tuning, bars, strings and frets as the GP5 it was made from', async () => {
    const gp = scoreToProject(await readScore({ name: 'riff.gp5', data: bytes('test/fixtures/guitarpro/riff.gp5') }), build, {
      importer: 'x',
    });
    const ms = await read('riff.mscz');
    const tab = (p: Project) => p.tracks.find((t) => t.kind === 'tab');
    const frets = (p: Project) =>
      tab(p)!.measures.map((m) => m.beats.map((b) => [b.duration, b.dots, b.rest, b.notes.map((n) => [n.string, n.fret])]));
    expect(ms.meta.source).toEqual({ importer: 'format-musescore', fileName: 'riff.mscz' });
    expect([ms.title, ms.tempoMap[0]!.bpm]).toEqual(['Fixture Riff', 96]);
    expect(tab(ms)!.tuning).toEqual(tab(gp)!.tuning);
    expect(frets(ms)).toEqual(frets(gp));
    expect(tab(ms)!.measures[1]!.beats.at(-1)!.notes[0]!.techniques).toEqual([{ type: 'dead' }]);
  });

  it.each(['band.mscz', 'band.mscx'])('%s: voice, piano and drums, words, chords, tempo, meter and key', async (name) => {
    const song = await read(name);
    expect([song.title, song.artist]).toEqual(['Fixture Band', 'Tonwerk']);
    expect(song.tempoMap).toEqual([
      { tick: 0, bpm: 100 },
      { tick: 7680, bpm: 120 },
    ]);
    expect(song.meterMap).toEqual([
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 2, numerator: 3, denominator: 4 },
    ]);
    expect(song.keyMap).toEqual([{ tick: 0, tonic: 7, mode: 'major' }]);
    expect(song.chords).toEqual([
      { tick: 0, chord: 'G' },
      { tick: 3840, chord: 'Em7' },
      { tick: 7680, chord: 'D/F#' },
    ]);
    const [voice, piano, drums] = song.tracks;
    expect(voice).toMatchObject({ name: 'Voice', instrument: { gmProgram: 52 } });
    expect(voice?.kind === 'instrument' && voice.lyrics?.map((l) => [l.tick, l.text])).toEqual([
      [0, 'Sun'],
      [960, 'light '],
      [1920, 'falls '],
    ]);
    expect(notesOf(voice)).toEqual([
      [0, 960, 67],
      [960, 960, 71],
      [1920, 1920, 74],
      [3840, 3840, 76],
      [7680, 2880, 74],
    ]);
    expect(piano).toMatchObject({ instrument: { gmProgram: 0 } });
    expect(notesOf(piano)).toContainEqual([3840, 3840, 40]);
    expect(drums).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    // the kick under the hi-hat's eighths was written tied; it comes back as one note
    expect(notesOf(drums).filter(([, , pitch]) => pitch === 36)).toEqual([
      [0, 960, 36],
      [1920, 960, 36],
    ]);
  });

  it('a file that is no score is an error', async () => {
    await expect(readMuseScore(new TextEncoder().encode('<html/>').buffer as ArrayBuffer, build, { importer: 'x' })).rejects.toThrow(
      'not a MuseScore file',
    );
  });

  describe('saved for MuseScore (own writer)', () => {
    const again = async (project: Project) => {
      const mscz = await writeMscz(writeMscx(alphaTab, projectToScore(alphaTab, project)));
      return readMuseScore(await mscz.arrayBuffer(), build, { importer: 'format-musescore', fileName: 'again.mscz' });
    };

    it('a band comes back with its notes, drums, words, chords, tempo, meter and key', async () => {
      const original = await read('band.mscz');
      const copy = await again(original);
      for (const key of ['title', 'artist', 'tempoMap', 'meterMap', 'keyMap', 'chords'] as const) {
        expect(copy[key]).toEqual(original[key]);
      }
      copy.tracks.forEach((track, i) => {
        // drums ring as they like: how long they are written does not count
        const notes = (t: typeof track | undefined) => notesOf(t).map(([tick, ticks, pitch]) => [tick, i === 2 ? 0 : ticks, pitch]);
        expect(notes(track)).toEqual(notes(original.tracks[i]));
        expect(track).toMatchObject({ name: original.tracks[i]!.name });
      });
      const words = (p: Project) => p.tracks.flatMap((t) => (t.kind === 'instrument' ? (t.lyrics ?? []) : []));
      expect(words(copy)).toEqual(words(original));
      expect(copy.tracks[2]).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    });

    it('staccato, slurs and pizzicato come back as they were, their notes as long as written', async () => {
      const project = { ...createProject('Strings'), tracks: [] as Project['tracks'] };
      const hows = ['legato', 'legato', undefined, 'staccato', 'pizzicato', 'pizzicato', undefined] as const;
      const notes = hows.map((articulation, i) => ({
        tick: i * 960,
        durationTicks: 960,
        pitch: 60 + i,
        velocity: 78,
        ...(articulation && { articulation }),
      }));
      const track = createTrack('instrument', 'Violin') as Extract<Project['tracks'][number], { kind: 'instrument' }>;
      project.tracks = [{ ...track, instrument: { gmProgram: 40 }, clips: [{ id: 'c', startTick: 0, lengthTicks: 7680, notes }] }];
      const back = (p: Project) => p.tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips.flatMap((c) => c.notes) : []));
      expect(back(await again(project))).toEqual(notes);
      // and by way of MusicXML
      const xml = writeMusicXml(alphaTab, projectToScore(alphaTab, project));
      const score = await readScore({ name: 'a.musicxml', data: new TextEncoder().encode(xml).buffer as ArrayBuffer });
      const played = back(scoreToProject(score, build, { importer: 'x' }));
      expect(played.map((n) => [n.durationTicks, n.articulation])).toEqual(notes.map((n) => [n.durationTicks, n.articulation]));
    });

    it('a tab keeps its tuning, strings and frets', async () => {
      const original = await read('riff.mscz');
      const copy = await again(original);
      const tab = (p: Project) => p.tracks.find((t) => t.kind === 'tab')!;
      expect(tab(copy).tuning).toEqual(tab(original).tuning);
      expect(tab(copy).measures.map((m) => m.beats.map((b) => [b.duration, b.dots, b.notes.map((n) => [n.string, n.fret])]))).toEqual(
        tab(original).measures.map((m) => m.beats.map((b) => [b.duration, b.dots, b.notes.map((n) => [n.string, n.fret])])),
      );
    });

    it('names MuseScore’s own instrument for each part, so it plays its own sound', () => {
      const project = { ...createProject('Pick'), tracks: [] as Project['tracks'] };
      const track = (gmProgram: number) => ({
        ...(createTrack('instrument', 'x') as Extract<Project['tracks'][number], { kind: 'instrument' }>),
        instrument: { gmProgram },
        clips: [{ id: 'c', startTick: 0, lengthTicks: 3840, notes: [{ tick: 0, durationTicks: 960, pitch: 60, velocity: 90 }] }],
      });
      project.tracks = [track(0), track(40), track(33), track(56)];
      const xml = writeMscx(alphaTab, projectToScore(alphaTab, project));
      expect([...xml.matchAll(/<instrumentId>([^<]+)</g)].map((m) => m[1])).toEqual([
        'keyboard.piano',
        'strings.violin',
        'pluck.bass',
        'brass.trumpet.bflat',
      ]);
    });
  });
});
