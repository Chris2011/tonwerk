import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readLmms } from '../../plugins/format-lmms/src/readLmms';
import { createProject, createTrack } from '@/project/schema';
import { GM_DRUMS, type Project } from '@/project/types';

// Self-made, in the shape LMMS 1.2 writes.
const xml = readFileSync('test/fixtures/lmms/band.mmp', 'utf8');
const buffer = (b: Uint8Array) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
const read = (text: string | Uint8Array) =>
  readLmms(
    buffer(typeof text === 'string' ? new TextEncoder().encode(text) : text),
    { newProject: createProject, newTrack: createTrack },
    {
      importer: 'format-lmms',
      fileName: 'band.mmp',
    },
  );
const clips = (p: Project, name: string) => {
  const track = p.tracks.find((t) => t.name === name);
  return track?.kind === 'instrument'
    ? track.clips.map((c) => ({ start: c.startTick, length: c.lengthTicks, notes: c.notes.map((n) => [n.tick, n.durationTicks, n.pitch]) }))
    : [];
};

describe('LMMS projects', () => {
  it('reads tempo, tracks, sounds and faders', async () => {
    const p = await read(xml);
    expect(p).toMatchObject({ title: 'band', tempoMap: [{ tick: 0, bpm: 96 }], meterMap: [{ bar: 0, numerator: 4, denominator: 4 }] });
    // the sample track holds no notes
    expect(p.tracks.map((t) => t.name)).toEqual(['Kick', 'Hat', 'Lead', 'Low']);
    expect(p.tracks).toMatchObject([
      { instrument: { instrumentId: GM_DRUMS }, volumeDb: -6, pan: -0.5 },
      { instrument: { instrumentId: GM_DRUMS } },
      { instrument: { gmProgram: 81 }, volumeDb: 0, mute: false },
      { instrument: { gmProgram: 33 }, mute: true },
    ]);
  });

  it('reads notes at their sounding pitch and leaves muted patterns out', async () => {
    expect(clips(await read(xml), 'Lead')).toEqual([
      {
        start: 0,
        length: 3840,
        notes: [
          [0, 960, 60],
          [960, 960, 64],
          [1920, 1920, 69],
        ],
      },
    ]);
  });

  it('puts every beat where the song plays it, repeated to its length', async () => {
    const p = await read(xml);
    // one and a half bars of a one-bar beat
    expect(clips(p, 'Kick')).toEqual([
      {
        start: 0,
        length: 5760,
        notes: [
          [0, 240, 36],
          [1920, 240, 36],
          [3840, 240, 36],
        ],
      },
    ]);
    expect(clips(p, 'Hat')).toEqual([
      {
        start: 0,
        length: 5760,
        notes: [
          [480, 240, 46],
          [4320, 240, 46],
        ],
      },
      { start: 7680, length: 3840, notes: [[0, 240, 46]] },
    ]);
  });

  it('opens the packed kind and the names of LMMS 1.3 as the same song', async () => {
    const bytes = new TextEncoder().encode(xml);
    const size = new Uint8Array(4);
    new DataView(size.buffer).setUint32(0, bytes.length);
    const packed = await read(new Uint8Array([...size, ...deflateSync(bytes)]));
    // 1.3 renamed the elements and counts keys as MIDI does
    const newer = await read(
      xml
        .replace(/(<\/?)pattern\b/g, '$1midiclip')
        .replace(/(<\/?)bbtrack\b/g, '$1patterntrack')
        .replace(/(<\/?)bbtco\b/g, '$1patternclip')
        .replace(/\b(key|basenote)="(\d+)"/g, (_, name: string, n: string) => `${name}="${Number(n) + 12}"`),
    );
    const song = await read(xml);
    for (const other of [packed, newer]) {
      expect(other.tracks.map((t) => [t.name, clips(other, t.name)])).toEqual(song.tracks.map((t) => [t.name, clips(song, t.name)]));
    }
  });

  it('opens noises and recorded beats muted', async () => {
    const p = await read(xml.replace('drums/kick01.ogg', 'effects/zap03.ogg'));
    expect(p.tracks[0]).toMatchObject({ name: 'Kick', mute: true });
  });

  it('refuses other files', async () => {
    await expect(read('<project/>')).rejects.toThrow('not an LMMS project');
    await expect(read('<lmms-project type="instrumenttracksettings"/>')).rejects.toThrow('without a song');
  });
});
