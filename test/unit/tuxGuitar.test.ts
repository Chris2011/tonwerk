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

  describe('TuxGuitar 1.x (binary)', () => {
    /** What both formats must agree on – without the ids every read makes anew. */
    const shape = (p: Project) => ({
      title: p.title,
      artist: p.artist,
      tempoMap: p.tempoMap,
      meterMap: p.meterMap,
      keyMap: p.keyMap,
      tracks: p.tracks.map((t) =>
        t.kind === 'tab'
          ? { kind: t.kind, name: t.name, instrument: t.instrument, tuning: t.tuning, capo: t.capo, sound: t.sound, measures: t.measures }
          : { kind: t.kind, name: t.name, instrument: t.kind === 'instrument' ? t.instrument : undefined, notes: notesOf(t) },
      ),
    });
    // TuxGuitar 1.0 and 1.1 know no "let ring": their files leave it out
    const withoutLetRing = (p: ReturnType<typeof shape>) =>
      JSON.parse(
        JSON.stringify(p)
          .replace(/,?\{"type":"letRing"\}/g, '')
          .replace(/"techniques":\[\],?/g, '')
          .replace(/,}/g, '}'),
      );

    it.each([
      ['riff', ['10', '11', '12', '13', '15']],
      ['band', ['10', '12', '15']],
      ['fx', ['10', '12', '15']],
    ] as const)('%s: every 1.x version gives the same song as TuxGuitar 2', async (name, versions) => {
      const two = shape(await read(`${name}.tg`));
      for (const v of versions) {
        const one = shape(await read(`${name}-v${v}.tg`));
        expect(Number(v) < 12 ? withoutLetRing(one) : one, `version 1.${v.slice(1)}`).toEqual(Number(v) < 12 ? withoutLetRing(two) : two);
      }
    });

    it('reads the techniques, the capo and the tuning of the effects file', async () => {
      const fx = await read('fx-v15.tg');
      const tab = tabOf(fx);
      expect([tab.capo, tab.tuning]).toEqual([2, [40, 45, 50, 55, 59, 64]]);
      const types = tab.measures.flatMap((m) => m.beats.flatMap((b) => b.notes.flatMap((n) => (n.techniques ?? []).map((t) => t.type))));
      expect(new Set(types)).toEqual(new Set(['hammer', 'slide', 'bend', 'vibrato', 'palmMute', 'harmonic', 'letRing', 'tie']));
    });
  });
});
