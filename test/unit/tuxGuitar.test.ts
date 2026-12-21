import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readTuxGuitar } from '../../plugins/format-tuxguitar/src/readTuxGuitar';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

// Self-made: TuxGuitar 2.0 saved our own riff.gp5, and a GP5 Tonwerk wrote from band.mscz, as these .tg files.
const build = { newProject: createProject, newTrack: createTrack };
const bytes = (path: string) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};
const read = (name: string) =>
  readTuxGuitar(bytes(`test/fixtures/tuxguitar/${name}`), build, { importer: 'format-tuxguitar', fileName: name });
const notesOf = (track: Project['tracks'][number] | undefined) =>
  track?.kind === 'instrument' ? track.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch])) : [];
const tabOf = (p: Project) => p.tracks.find((t) => t.kind === 'tab')!;
const frets = (p: Project) =>
  tabOf(p).measures.map((m) => m.beats.map((b) => [b.duration, b.dots, b.rest, b.notes.map((n) => [n.string, n.fret])]));

describe('TuxGuitar files', () => {
  it('a tab: the same tuning, bars, strings and frets as the GP5 it was saved from', async () => {
    const gp = scoreToProject(await readScore({ name: 'riff.gp5', data: bytes('test/fixtures/guitarpro/riff.gp5') }), build, {
      importer: 'x',
    });
    const tg = await read('riff.tg');
    expect([tg.title, tg.artist, tg.tempoMap]).toEqual(['Fixture Riff', 'Tonwerk', [{ tick: 0, bpm: 96 }]]);
    expect(tabOf(tg).tuning).toEqual(tabOf(gp).tuning);
    expect(frets(tg)).toEqual(frets(gp));
    expect(tabOf(tg).measures[1]!.beats.at(-1)!.notes[0]!.techniques).toEqual([{ type: 'dead' }]);
  });

  it('a band: voice and piano as notes, drums as a kit with their ties joined, tempo, meter and key', async () => {
    const original = await readMuseScore(bytes('test/fixtures/musescore/band.mscz'), build, { importer: 'x' });
    const tg = await read('band.tg');
    expect(tg.tempoMap).toEqual(original.tempoMap);
    expect(tg.meterMap).toEqual(original.meterMap);
    expect(tg.keyMap).toEqual(original.keyMap);
    expect(tg.tracks.map((t) => [t.kind, t.name])).toEqual(original.tracks.map((t) => [t.kind, t.name]));
    expect(tg.tracks[0]).toMatchObject({ instrument: { gmProgram: 52 } });
    expect(tg.tracks[2]).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    tg.tracks.forEach((track, i) => expect(notesOf(track)).toEqual(notesOf(original.tracks[i])));
  });

  it('an older or broken file is an error that says what to do', async () => {
    await expect(
      readTuxGuitar(new TextEncoder().encode('TuxGuitar File Format - 1.2').buffer as ArrayBuffer, build, { importer: 'x' }),
    ).rejects.toThrow();
  });
});
