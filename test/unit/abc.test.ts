import { readFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { isAbc, readAbc } from '../../plugins/format-abc/src/readAbc';
import { writeAbc } from '../../plugins/format-abc/src/writeAbc';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

const build = { newProject: createProject, newTrack: createTrack };
const morning = readFileSync('test/fixtures/abc/morning.abc', 'utf8');
const read = (text: string) => readAbc(text, build, { importer: 'format-abc', fileName: 'morning.abc' });
const notesOf = (track: Project['tracks'][number] | undefined) =>
  track?.kind === 'instrument' ? track.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch])) : [];
const lyricsOf = (track: Project['tracks'][number] | undefined) =>
  track?.kind === 'instrument' ? (track.lyrics ?? []).map((l) => [l.tick, l.text]) : [];

describe('ABC notation', () => {
  it('reads the first tune: header, two voices, notes, a tie, a triplet, broken rhythm, accidentals', () => {
    const tune = read(morning);
    expect([tune.title, tune.artist]).toEqual(['Fixture Morning', 'Tonwerk']);
    expect(tune.tempoMap).toEqual([{ tick: 0, bpm: 100 }]);
    expect(tune.meterMap).toEqual([
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 2, numerator: 3, denominator: 4 },
    ]);
    expect(tune.keyMap).toEqual([{ tick: 0, tonic: 7, mode: 'major' }]);
    const [melody, bass] = tune.tracks;
    expect(melody).toMatchObject({ name: 'Melody', instrument: { gmProgram: 73 } });
    expect(notesOf(melody)).toEqual([
      [0, 960, 67],
      [960, 480, 69],
      [1440, 480, 71],
      [1920, 960, 72],
      [2880, 720, 71],
      [3600, 240, 69],
      [3840, 2880, 67],
      [6720, 320, 64],
      [7040, 320, 66],
      [7360, 320, 67],
      [7680, 960, 73],
      [8640, 960, 72],
      [9600, 960, 74],
    ]);
    expect(bass).toMatchObject({ name: 'Bass', instrument: { gmProgram: 32 } });
    expect(notesOf(bass)).toEqual([
      [0, 1920, 43],
      [1920, 1920, 38],
      [3840, 3840, 40],
      [7680, 2880, 38],
    ]);
  });

  it('reads chord symbols and the words, a syllable on each sung note', () => {
    const tune = read(morning);
    expect(tune.chords).toEqual([
      { tick: 0, chord: 'G' },
      { tick: 3840, chord: 'Em' },
      { tick: 7680, chord: 'D/F#' },
    ]);
    expect(lyricsOf(tune.tracks[0])).toEqual([
      [0, 'Sun'],
      [960, 'light '],
      [1440, 'falls '],
      [1920, 'on '],
      [2880, 'the '],
      [3600, 'hill, '],
      [3840, 'here '],
      [7040, 'a'],
      [7360, 'gain '],
      [7680, 'we '],
      [8640, 'go '],
      [9600, 'home '],
    ]);
  });

  it('knows a pasted tune from other text', () => {
    expect(isAbc(morning)).toBe(true);
    expect(isAbc('Am  C\nHello there')).toBe(false);
  });

  it('writes a song as ABC and reads it back the same – outside the triplet, which the score snaps to sixteenths', () => {
    const tune = read(morning);
    const abc = writeAbc(projectToScore(alphaTab, tune));
    expect(abc).toContain('V:1 name="Melody"');
    expect(abc).toContain('[M:3/4]');
    const again = read(abc);
    const outside = (rows: number[][]) => rows.filter(([tick]) => tick! < 6720 || tick! >= 7680);
    for (const key of ['title', 'artist', 'tempoMap', 'meterMap', 'keyMap', 'chords'] as const) {
      expect(again[key]).toEqual(tune[key]);
    }
    tune.tracks.forEach((track, i) => {
      expect(again.tracks[i]).toMatchObject({ name: track.name, instrument: track.kind === 'instrument' ? track.instrument : {} });
      expect(outside(notesOf(again.tracks[i]))).toEqual(outside(notesOf(track)));
    });
    expect(lyricsOf(again.tracks[0]).filter(([tick]) => Number(tick) < 6720)).toEqual(
      lyricsOf(tune.tracks[0]).filter(([tick]) => Number(tick) < 6720),
    );
  });

  it('staccato and slurs: read, and written the same way', () => {
    const how = (text: string) => {
      const [track] = read(text).tracks;
      return track?.kind === 'instrument' ? track.clips[0]!.notes.map((n) => n.articulation?.[0] ?? '-').join('') : '';
    };
    const tune = 'X:1\nL:1/4\nK:C\n.c (d e f) | (3(cde) .[ce] z (c | d2) e ^f |]\n';
    expect(how(tune)).toBe('sll-ll-ssl---');
    const abc = writeAbc(projectToScore(alphaTab, read(tune)));
    expect(abc).toContain('.c (d e f)');
    expect(how(abc)).toBe(how(tune));
  });

  it('writes drums on channel 10 and reads them back as drums', () => {
    const project = createProject('Beat');
    const kit = createTrack('instrument', 'Drums');
    project.tracks = [
      {
        ...kit,
        kind: 'instrument',
        instrument: { instrumentId: 'gm-drums' },
        clips: [
          {
            id: 'd',
            startTick: 0,
            lengthTicks: 3840,
            notes: [
              { tick: 0, durationTicks: 960, pitch: 36, velocity: 90 },
              { tick: 960, durationTicks: 960, pitch: 38, velocity: 90 },
            ],
          },
        ],
      },
    ] as Project['tracks'];
    const again = read(writeAbc(projectToScore(alphaTab, project)));
    expect(again.tracks[0]).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    expect(notesOf(again.tracks[0]).map(([tick, , pitch]) => [tick, pitch])).toEqual([
      [0, 36],
      [960, 38],
    ]);
  });
});
