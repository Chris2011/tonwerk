import { describe, expect, it } from 'vitest';
import { readMidi } from '@/plugins/builtin/format-midi/readMidi';
import { createProject, createTrack } from '@/project/schema';

const build = { newProject: createProject, newTrack: createTrack };
const source = { importer: 'test', fileName: 'song.mid' };

/** Variable-length quantity, as MIDI writes delta times. */
const vlq = (n: number): number[] => {
  const bytes = [n & 0x7f];
  while ((n >>= 7)) {
    bytes.unshift((n & 0x7f) | 0x80);
  }
  return bytes;
};
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
/** A track chunk from [delta, ...event bytes] pairs; the end-of-track event is added. */
const track = (...events: [number, ...number[]][]) => {
  const body = [...events.flatMap(([delta, ...bytes]) => [...vlq(delta), ...bytes]), 0, 0xff, 0x2f, 0];
  return [...ascii('MTrk'), ...u32(body.length), ...body];
};
const smf = (format: number, division: number, ...tracks: number[][]) =>
  new Uint8Array([...ascii('MThd'), ...u32(6), 0, format, 0, tracks.length, division >> 8, division & 255, ...tracks.flat()]).buffer;
const meta = (type: number, ...data: number[]): number[] => [0xff, type, data.length, ...data];

describe('MIDI reader', () => {
  // 480 ticks per quarter, so every tick doubles to our 960.
  const song = smf(
    1,
    480,
    track(
      [0, ...meta(0x03, ...ascii('Waltz  '))],
      [0, ...meta(0x51, 0x07, 0xa1, 0x20)], // 500 000 µs per quarter = 120 BPM
      [0, ...meta(0x58, 4, 2, 24, 8)], // 4/4
      [0, ...meta(0x59, 2, 0)], // D major
      [1920, ...meta(0x58, 3, 2, 24, 8)], // bar 1: 3/4
      [0, ...meta(0x51, 0x09, 0x27, 0xc0)], // 600 000 µs = 100 BPM
      [0, ...meta(0x59, 0, 1)], // A minor
    ),
    track(
      [0, ...meta(0x03, ...ascii('Keys'))],
      [0, 0xc0, 4], // channel 1: electric piano
      [0, 0x90, 60, 100],
      [0, 64, 90], // running status: a second note on
      [480, 0x80, 60, 0],
      [0, 0x90, 64, 0], // note on with velocity 0 = note off
      [0, 0x99, 36, 120], // channel 10: bass drum
      [240, 0x89, 36, 0],
    ),
  );

  it('a part that bends notes on a channel of its own is one part, another instrument is not', () => {
    const file = (format: number) =>
      smf(
        format,
        480,
        track(
          ...([
            [0, 0xc0, 25],
            [0, 0xc1, 25],
            [0, 0xc2, 33],
          ] as [number, ...number[]][]),
          [0, 0x90, 60, 90],
          [480, 0x80, 60, 0],
          [0, 0x91, 62, 90],
          [0, 0x92, 40, 90],
          [480, 0x81, 62, 0],
          [0, 0x82, 40, 0],
        ),
      );
    const pitches = (format: number) =>
      readMidi(file(format), build, source).tracks.map((t) => t.kind === 'instrument' && t.clips[0]!.notes.map((n) => n.pitch));
    expect(pitches(1)).toEqual([[60, 62], [40]]);
    expect(pitches(0)).toEqual([[60], [62], [40]]);
  });

  it('reads tempo, meter and key changes, and scales ticks to 960 per quarter', () => {
    const project = readMidi(song, build, source);
    expect(project.title).toBe('Waltz');
    expect(project.meta.source).toEqual(source);
    expect(project.tempoMap).toEqual([
      { tick: 0, bpm: 120 },
      { tick: 3840, bpm: 100 },
    ]);
    expect(project.meterMap).toEqual([
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 1, numerator: 3, denominator: 4 },
    ]);
    expect(project.keyMap).toEqual([
      { tick: 0, tonic: 2, mode: 'major' },
      { tick: 3840, tonic: 9, mode: 'minor' },
    ]);
  });

  it('makes one instrument track per channel; channel 10 is the drum kit', () => {
    const [keys, drums] = readMidi(song, build, source).tracks;
    expect(keys).toMatchObject({ kind: 'instrument', name: 'Keys', instrument: { gmProgram: 4 } });
    expect(drums).toMatchObject({ kind: 'instrument', name: 'Keys', instrument: { instrumentId: 'gm-drums' } });
    const notes = (t: typeof keys) => (t?.kind === 'instrument' ? t.clips[0]!.notes : []);
    expect(notes(keys)).toEqual([
      { tick: 0, durationTicks: 960, pitch: 60, velocity: 100 },
      { tick: 0, durationTicks: 960, pitch: 64, velocity: 90 },
    ]);
    expect(notes(drums)).toEqual([{ tick: 960, durationTicks: 480, pitch: 36, velocity: 120 }]);
  });

  it('karaoke (.kar): the words on the melody, lines from "/" and "\\", the title from "@T"', () => {
    const kar = smf(
      1,
      480,
      track([0, ...meta(0x01, ...ascii('@KMIDI KARAOKE FILE'))], [0, ...meta(0x01, ...ascii('@TMorning'))]),
      track([0, 0x90, 36, 90], [960, 0x80, 36, 0]), // a bass line: no words on it
      track(
        [0, ...meta(0x01, ...ascii('\\Mor'))],
        [0, 0x91, 60, 100],
        [240, 0x81, 60, 0],
        [0, ...meta(0x01, ...ascii('ning'))],
        [0, 0x91, 62, 100],
        [240, 0x81, 62, 0],
        [0, ...meta(0x01, ...ascii('/Light'))],
        [0, 0x91, 64, 100],
        [480, 0x81, 64, 0],
      ),
    );
    const project = readMidi(kar, build, { importer: 'test', fileName: 'song.kar' });
    expect(project.title).toBe('Morning');
    const [bass, melody] = project.tracks;
    expect(bass?.kind === 'instrument' && bass.lyrics).toBeFalsy();
    expect(melody?.kind === 'instrument' && melody.lyrics).toEqual([
      { tick: 0, text: 'Mor', line: true },
      { tick: 480, text: 'ning' },
      { tick: 960, text: 'Light', line: true },
    ]);
  });

  it('lyric events where there are some; plain text events of other files are no words', () => {
    const notes = (...events: [number, ...number[]][]) => track(...events, [0, 0x90, 60, 100], [480, 0x80, 60, 0]);
    const sung = readMidi(
      smf(0, 480, notes([0, ...meta(0x01, ...ascii('(c) Someone'))], [0, ...meta(0x05, ...ascii('La '))])),
      build,
      source,
    );
    expect(sung.tracks[0]?.kind === 'instrument' && sung.tracks[0].lyrics).toEqual([{ tick: 0, text: 'La ', line: true }]);
    const plain = readMidi(smf(0, 480, notes([0, ...meta(0x01, ...ascii('(c) Someone'))])), build, source);
    expect(plain.tracks[0]?.kind === 'instrument' && plain.tracks[0].lyrics).toBeUndefined();
  });

  it('refuses what it cannot read', () => {
    expect(() => readMidi(new Uint8Array([1, 2, 3, 4]).buffer, build, source)).toThrow('not a MIDI file');
    expect(() => readMidi(smf(1, 0xe728), build, source)).toThrow('SMPTE');
    expect(() => readMidi(smf(2, 480), build, source)).toThrow('type 2');
    const cut = new Uint8Array(song).slice(0, 60).buffer;
    expect(() => readMidi(cut, build, source)).toThrow();
  });
});
