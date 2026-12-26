import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readSoundCraft } from '../../plugins/format-soundcraft/src/readSoundCraft';
import { createProject, createTrack } from '@/project/schema';
import { GM_DRUMS, type Project } from '@/project/types';
import { zip } from '@/shared/zip';

// Self-made, in the shape of SoundCraft's published session format.
const json = readFileSync('test/fixtures/soundcraft/band.scraft', 'utf8');
const readData = (data: ArrayBuffer) =>
  readSoundCraft(data, { newProject: createProject, newTrack: createTrack }, { importer: 'format-soundcraft', fileName: 'band.scraft' });
const read = (session: unknown) =>
  readData(new TextEncoder().encode(typeof session === 'string' ? session : JSON.stringify(session)).buffer as ArrayBuffer);
const clips = (p: Project, name: string) => {
  const track = p.tracks.find((t) => t.name === name);
  return track?.kind === 'instrument'
    ? track.clips.map((c) => [c.startTick, c.lengthTicks, c.notes.map((n) => [n.tick, n.durationTicks, n.pitch])])
    : [];
};

describe('SoundCraft sessions', () => {
  it('reads tempo, meter, key, markers, tracks, sounds and faders', async () => {
    const p = await read(json);
    expect(p).toMatchObject({
      title: 'Band',
      tempoMap: [
        { tick: 0, bpm: 120 },
        { tick: 7680, bpm: 60 },
      ],
      meterMap: [
        { bar: 0, numerator: 4 },
        { bar: 2, numerator: 3 },
      ],
      keyMap: [
        { tick: 0, tonic: 9, mode: 'minor' },
        { tick: 7680, tonic: 10, mode: 'major' },
      ],
      markers: [{ tick: 7680, name: 'Slow' }],
      masterDb: -3,
    });
    // the recording and the master hold no notes
    expect(p.tracks).toMatchObject([
      { name: 'Drums', instrument: { instrumentId: GM_DRUMS }, volumeDb: -6, pan: 0 },
      { name: 'Lead', instrument: { gmProgram: 81 }, pan: -0.5, mute: false },
      { name: 'Low', instrument: { gmProgram: 33 }, pan: 0, mute: true },
    ]);
    expect(p.tracks).toHaveLength(3);
  });

  it('places clips given in samples at their tick, across a tempo change, and cuts what they hide', async () => {
    expect(clips(await read(json), 'Lead')).toEqual([
      [
        3840,
        3840,
        [
          [0, 960, 69],
          [960, 960, 72],
          [2880, 960, 76],
        ],
      ],
      [8640, 960, [[0, 960, 74]]],
    ]);
  });

  it('reads the session in a .scraftz', async () => {
    const packed = await zip([
      { name: 'Audio Files/Take.wav', data: new Blob(['x']) },
      { name: 'Band.scraft', data: new Blob([json]) },
    ]);
    expect((await readData(await packed.arrayBuffer())).tracks).toHaveLength(3);
  });

  it('says when a session holds only recordings or is too new, and refuses other files', async () => {
    const session = JSON.parse(json);
    await expect(read({ ...session, tracks: [session.tracks[3]] })).rejects.toMatchObject({ code: 'format-soundcraft.noNotes' });
    await expect(read({ ...session, format_version: 4 })).rejects.toMatchObject({ code: 'format-soundcraft.newer' });
    await expect(read('{"tracks":[]}')).rejects.toThrow('not a SoundCraft session');
    // broken parts are left out instead of failing the whole song
    const broken = { ...session, tempo: null, markers: [null], key_signatures: [7], tracks: [null, { kind: 'Midi' }, ...session.tracks] };
    expect((await read(broken)).tracks).toHaveLength(3);
  });
});
