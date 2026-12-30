import { readFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { asHits, beatsOfBar, snap } from '@/project/writtenNotes';
import { readMidi } from '@/plugins/builtin/format-midi/readMidi';
import { fromScore } from '@/plugins/builtin/studio/fromScore';
import { createProject, createTrack } from '@/project/schema';
import { withTabs } from '@/project/tab';

const G = 240; // a sixteenth at 960 ticks per quarter
const build = { newProject: createProject, newTrack: createTrack };

describe('MIDI notes into written beats', () => {
  it('snaps to sixteenths and never lets a note vanish', () => {
    expect(snap([{ start: 250, end: 300, pitch: 60 }], G)).toEqual([{ start: 240, end: 480, pitch: 60 }]);
  });

  it('fills a bar with notes, dotted values and rests', () => {
    const beats = beatsOfBar(
      [
        { start: 0, end: 3 * G, pitch: 60 }, // dotted eighth
        { start: 3 * G, end: 4 * G, pitch: 62 }, // sixteenth
        { start: 8 * G, end: 16 * G, pitch: 64 }, // half, after a quarter rest
      ],
      0,
      16 * G,
      G,
    );
    expect(beats.map((b) => [b.duration, b.dots, b.notes.map((n) => n.pitch)])).toEqual([
      [8, 1, [60]],
      [16, 0, [62]],
      [4, 0, []],
      [2, 0, [64]],
    ]);
  });

  const T = 320; // an eighth of a triplet
  const line = (...places: [start: number, end: number][]) => places.map(([start, end], i) => ({ start, end, pitch: 60 + i }));
  const read = (notes: ReturnType<typeof line>, from = 0, to = 16 * G) =>
    beatsOfBar(snap(notes, G), from, to, G).map(
      (b) =>
        `${b.duration}${'.'.repeat(b.dots)}${b.tuplet ? 't' : ''} ${b.notes.map((n) => (n.tied ? '~' : '') + n.pitch).join(' ') || 'r'}`,
    );

  it('writes triplets where notes begin on thirds of a quarter, also played loosely', () => {
    expect(read(line([0, T], [T, 2 * T], [2 * T, 3 * T], [960, 1440], [1440, 1920]))).toEqual([
      '8t 60',
      '8t 61',
      '8t 62',
      '8 63',
      '8 64',
      '2 r',
    ]);
    expect(read(line([9, 300], [335, 610], [628, 950]))).toEqual(['8t 60', '8t 61', '8t 62', '2. r']);
    // swing: long, short
    expect(read(line([0, 2 * T], [2 * T, 960]))).toEqual(['4t 60', '8t 61', '2. r']);
    // sixteenths played loosely stay sixteenths
    expect(read(line([20, 230], [265, 480], [455, 700], [735, 960]))).toEqual(['16 60', '16 61', '16 62', '16 63', '2. r']);
  });

  it('writes three quarters in the time of two, and one third alone', () => {
    expect(read(line([0, 2 * T], [2 * T, 4 * T], [4 * T, 6 * T]))).toEqual(['4t 60', '4t 61', '4t 62', '2 r']);
    expect(read(line([0, T]))).toEqual(['8t 60', '4t r', '2. r']);
    // held into a triplet: tied
    expect(read(line([0, 960 + T]))).toEqual(['4 60', '8t ~60', '4t r', '2 r']);
  });

  it('writes triplets of sixteenths in an eighth, beside straight notes too', () => {
    const S = 160;
    const run = (from: number): [number, number][] => [0, 1, 2].map((i) => [from + i * S, from + (i + 1) * S]);
    const beat = (...places: [number, number][]) => read(line(...places), 0, 960);
    expect(beat(...run(0), [480, 960])).toEqual(['16t 60', '16t 61', '16t 62', '8 63']);
    expect(beat([0, 240], [240, 480], ...run(480))).toEqual(['16 60', '16 61', '16t 62', '16t 63', '16t 64']);
    expect(beat([0, 2 * S], [2 * S, 480], [480, 960])).toEqual(['8t 60', '16t 61', '8 62']);
    // one alone, as somebody begins to write
    expect(beat([0, S])).toEqual(['16t 60', '8t r', '8 r']);
    // over the middle of the beat
    expect(beat([0, S], [S, 4 * S], [4 * S, 960])).toEqual(['16t 60', '8.t 61', '8t 62']);
    // played: both places inside the eighth
    expect(beat([12, 150], [170, 310], [335, 470], [490, 950])).toEqual(['16t 60', '16t 61', '16t 62', '8 63']);
    // played, but no triplets: sixteenths, and eighths of a triplet played short
    expect(beat([20, 160], [265, 420], [455, 600], [735, 800])).toEqual(['16 60', '16 61', '16 62', '16 63']);
    expect(beat([0, S], [T, 480], [2 * T, 800])).toEqual(['8t 60', '8t 61', '8t 62']);
  });

  it('writes drums until the next hit or the end of the beat, without ties', () => {
    const hits = [
      { start: 0, end: 16 * G, pitch: 49 }, // a crash that rings
      { start: 0, end: G, pitch: 42 },
      { start: 2 * G, end: 3 * G, pitch: 42 },
      { start: 4 * G, end: 5 * G, pitch: 38 },
      { start: 8 * G, end: 16 * G, pitch: 49 },
    ];
    expect(
      beatsOfBar(asHits(hits, G), 0, 16 * G, G).map((b) => `${b.duration} ${b.notes.map((n) => n.pitch + (n.tied ? '~' : ''))}`),
    ).toEqual(['8 49,42', '8 42', '4 38', '2 49']);
  });

  it('fills a bar whose line cuts a quarter', () => {
    // 7/8: the second bar begins half a quarter in
    const bar = 3360;
    expect(read(line([0, bar - 320], [bar - 320, bar + 160]), 0, bar)).toEqual(['2. 60', '16t ~60', '8t 61']);
    expect(read(line([bar - 320, bar + 160]), bar, 2 * bar)).toEqual(['16t ~60', '8t r', '2. r']);
  });

  it('ties a held note under a shorter one and into the next bar', () => {
    const notes = [
      { start: 0, end: 20 * G, pitch: 48 }, // held into bar 2
      { start: 0, end: 4 * G, pitch: 60 },
    ];
    expect(beatsOfBar(notes, 0, 16 * G, G).map((b) => b.notes)).toEqual([
      [
        { pitch: 48, tied: false },
        { pitch: 60, tied: false },
      ],
      [{ pitch: 48, tied: true }], // the rest of the bar: dotted half
    ]);
    expect(beatsOfBar(notes, 16 * G, 32 * G, G)).toEqual([
      { duration: 4, dots: 0, notes: [{ pitch: 48, tied: true }] },
      { duration: 2, dots: 1, notes: [] },
    ]);
  });
});

describe('Tonwerk project → alphaTab score (MIDI in the player)', () => {
  it('the riff from MIDI plays the same notes as the alphaTex original', () => {
    const data = readFileSync('test/fixtures/midi/riff.mid');
    const project = readMidi(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, build, {
      importer: 'format-midi',
      fileName: 'riff.mid',
    });
    const score = projectToScore(alphaTab, project);
    expect(score.title).toBe('riff');
    expect(score.masterBars).toHaveLength(2);
    expect(score.tempo).toBe(96);
    const [track] = score.tracks;
    expect(track!.playbackInfo.program).toBe(25);
    // A guitar is written an octave up: treble clef with an 8 below.
    expect(track!.staves[0]!.bars[0]).toMatchObject({ clef: alphaTab.model.Clef.G2, clefOttava: alphaTab.model.Ottavia._8vb });
    const sounding = track!.staves[0]!.bars.flatMap((bar) =>
      bar.voices[0]!.beats.flatMap((beat) => beat.notes.filter((n) => !n.isTieDestination).map((n) => n.realValue)),
    );
    expect(sounding).toEqual([40, 43, 45, 45, 48, 50, 40, 47, 52, 40]);
  });

  it('writes drums on the drum channel without a key, and a bass in the bass clef', () => {
    const project = createProject('Band');
    const part = (instrument: object, pitch: number) => {
      const track = createTrack('instrument', 'x');
      return track.kind === 'instrument'
        ? {
            ...track,
            instrument,
            clips: [{ id: 'c', startTick: 0, lengthTicks: 3840, notes: [{ tick: 0, durationTicks: 960, pitch, velocity: 90 }] }],
          }
        : track;
    };
    project.tracks = [part({ instrumentId: 'gm-drums' }, 36), part({ gmProgram: 33 }, 40)] as typeof project.tracks;
    project.keyMap = [{ tick: 0, tonic: 9, mode: 'minor' }];
    const [drums, bass] = projectToScore(alphaTab, project).tracks;
    expect(drums!.staves[0]!.isPercussion).toBe(true);
    expect(drums!.playbackInfo.primaryChannel).toBe(9);
    expect(bass!.staves[0]!.bars[0]!.clef).toBe(alphaTab.model.Clef.F4);
    expect(bass!.staves[0]!.bars[0]!.keySignature).toBe(0); // A minor: no sharps or flats
  });

  it('keeps the strings and the triplets of a song of the studio that was a tab', () => {
    const project = createProject('Riff');
    const tab = createTrack('tab', 'Guitar') as Extract<ReturnType<typeof createTrack>, { kind: 'tab' }>;
    const third = { duration: 8 as const, dots: 0, tuplet: [3, 2] as [number, number], rest: false, notes: [{ string: 1, fret: 5 }] };
    tab.measures = [{ beats: [] }, { beats: [third, third, third] }];
    project.tracks = [tab];
    const studio = fromScore(project);
    expect(studio.tracks[0]!.kind).toBe('instrument');
    const bars = projectToScore(alphaTab, withTabs(studio)).tracks[0]!.staves[0]!.bars;
    // silence fills both bars
    const lengths = bars.map((bar) => bar.voices[0]!.beats.map((b) => b.playbackDuration));
    expect(lengths).toEqual([[3840], [320, 320, 320, 2880]]);
    expect(bars[1]!.voices[0]!.beats.slice(0, 3).map((b) => [b.notes[0]!.string, b.notes[0]!.fret, b.playbackDuration])).toEqual([
      [2, 5, 320],
      [2, 5, 320],
      [2, 5, 320],
    ]);
  });

  it('a tab shorter than the song, with a bar left empty and one begun', () => {
    const project = createProject('Short');
    const tab = createTrack('tab', 'Guitar') as Extract<ReturnType<typeof createTrack>, { kind: 'tab' }>;
    const beat = { duration: 4 as const, dots: 0, rest: false, notes: [{ string: 1, fret: 5 }] };
    const third = { ...beat, duration: 8 as const, tuplet: [3, 2] as [number, number] };
    tab.measures = [{ beats: [beat] }, { beats: [] }, { beats: [beat, third] }];
    const flute = createTrack('instrument', 'Flute') as Extract<ReturnType<typeof createTrack>, { kind: 'instrument' }>;
    flute.clips = [{ id: 'f', startTick: 0, lengthTicks: 15360, notes: [{ tick: 0, durationTicks: 15360, pitch: 72, velocity: 78 }] }];
    project.tracks = [tab, flute];
    const { bars } = projectToScore(alphaTab, project).tracks[0]!.staves[0]!;
    expect(bars.map((bar) => bar.voices[0]!.beats.map((b) => b.playbackDuration))).toEqual([
      [960, 2880],
      [3840],
      [960, 320, 640, 1920],
      [3840],
    ]);
  });
});
