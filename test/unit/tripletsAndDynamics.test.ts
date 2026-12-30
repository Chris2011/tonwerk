import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { writeMscx } from '@/plugins/builtin/format-musescore/writeMuseScore';
import { DYNAMICS, levelsOf } from '@/project/dynamics';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';
import { readAbc } from '../../plugins/format-abc/src/readAbc';
import { writeAbc } from '../../plugins/format-abc/src/writeAbc';
import { readLilyPond } from '../../plugins/format-lilypond/src/readLilyPond';
import { checkLilyPond } from '../../plugins/format-lilypond/src/checkLilyPond';
import { tidyLilyPond } from '../../plugins/format-lilypond/src/tidyLilyPond';
import { writeLilyPond } from '../../plugins/format-lilypond/src/writeLilyPond';
import { readMei } from '../../plugins/format-mei/src/readMei';
import { writeMei } from '../../plugins/format-mei/src/writeMei';
import { withDottedAttributes } from '../fixtures/dottedAttributes';

withDottedAttributes();

const build = { newProject: createProject, newTrack: createTrack };
const T = 320;
const S = 160;
/** Three eighths in a quarter, a quarter, a chord and a note in triplet quarters, a rest – then a bar of straight notes, and one of short triplets. */
const PLACES: [tick: number, ticks: number, pitch: number, velocity: number][] = [
  [0, T, 60, 50],
  [T, T, 62, 50],
  [2 * T, T, 64, 50],
  [960, 960, 65, 50],
  [1920, 2 * T, 67, 106],
  [1920, 2 * T, 71, 106],
  [1920 + 2 * T, 2 * T, 69, 106],
  [3840, 480, 72, 106],
  [4320, 480, 71, 78],
  [4800, 2880, 67, 78],
  // sixteenths: three and an eighth, one with an eighth, one across the middle of its beat
  [7680, S, 60, 78],
  [7680 + S, S, 62, 78],
  [7680 + 2 * S, S, 64, 78],
  [8160, 480, 65, 78],
  [8640, 480, 64, 78],
  [9120, S, 62, 78],
  [9120 + S, 2 * S, 60, 78],
  [9600, S, 59, 78],
  [9600 + S, 3 * S, 60, 78],
  [9600 + 4 * S, 2 * S, 62, 78],
  [10560, 960, 60, 78],
];
function song(): Project {
  const project = createProject('Threes');
  const notes = PLACES.map(([tick, durationTicks, pitch, velocity]) => ({ tick, durationTicks, pitch, velocity }));
  project.tracks = [
    {
      ...createTrack('instrument', 'Piano'),
      kind: 'instrument',
      instrument: { gmProgram: 0 },
      clips: [{ id: 'c', startTick: 0, lengthTicks: 11520, notes }],
    },
  ] as Project['tracks'];
  return project;
}
const score = () => projectToScore(alphaTab, song());
const heard = (project: Project) =>
  project.tracks
    .flatMap((t) =>
      t.kind === 'instrument'
        ? t.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch, n.velocity]))
        : [],
    )
    .sort((a, b) => a[0]! - b[0]! || a[2]! - b[2]!);
const source = { importer: 'test', fileName: 'song' };
const viaAlphaTab = async (as: 'musicxml' | 'alphatex', name: string) => {
  const written = await writeProject(song(), as);
  return scoreToProject(await readScore({ name, data: written.slice().buffer as ArrayBuffer }), build, { importer: 'test' });
};

describe('triplets and dynamics, written and read again', () => {
  it.each([
    ['musicxml', 'a.musicxml'],
    ['alphatex', 'a.atex'],
  ] as const)('%s', async (as, name) => {
    expect(heard(await viaAlphaTab(as, name))).toEqual(PLACES);
  });
  it('MuseScore', async () => {
    const data = new TextEncoder().encode(writeMscx(alphaTab, score())).slice().buffer;
    expect(heard(await readMuseScore(data, build, source))).toEqual(PLACES);
  });
  it('ABC', () => {
    expect(heard(readAbc(writeAbc(score()), build, source))).toEqual(PLACES);
  });
  it('MEI', () => {
    expect(heard(readMei(writeMei(score()), build, source))).toEqual(PLACES);
  });
  it('LilyPond, with the velocities its own MIDI files have', () => {
    const own: Record<number, number> = { 50: 49, 78: 80, 106: 112 };
    const text = writeLilyPond(score());
    for (const each of [text, tidyLilyPond(text)]) {
      expect(heard(readLilyPond(each, build, source))).toEqual(PLACES.map(([a, b, c, v]) => [a, b, c, own[v]]));
      expect(checkLilyPond(each)).toEqual([]);
    }
  });
  // in Guitar Pro every part is on strings
  it.each([
    ['gp5', 'a.gp5'],
    ['gp7', 'a.gp'],
    ['gpx', 'a.gpx'],
  ] as const)('%s: beats and levels', async (as, name) => {
    const written = await writeProject(song(), as);
    const again = await readScore({ name, data: written.slice().buffer as ArrayBuffer });
    const beats = again.tracks[0]!.staves[0]!.bars.flatMap((b) => b.voices[0]!.beats);
    expect(beats.map((b) => b.absolutePlaybackStart)).toEqual([
      0,
      T,
      2 * T,
      960,
      1920,
      2560,
      3200,
      3840,
      4320,
      4800,
      ...PLACES.slice(10).map(([tick]) => tick),
    ]);
    expect(beats.filter((b) => b.notes.length).map((b) => DYNAMICS[b.notes[0]!.dynamics]!.name)).toEqual([
      'p',
      'p',
      'p',
      'p',
      'ff',
      'ff',
      'ff',
      'mf',
      'mf',
      ...PLACES.slice(10).map(() => 'mf'),
    ]);
  });
});

describe('how loud a part is written', () => {
  const names = (bars: (number | undefined)[][]) =>
    levelsOf(bars).map((bar) => bar.map((l) => (l === undefined ? '-' : DYNAMICS[l]!.name)).join(' '));

  it('takes written levels at once', () => {
    expect(
      names([
        [undefined, 50, 50],
        [92, 92, 36],
      ]),
    ).toEqual(['- p p', 'f f pp']);
  });
  it('takes played music by the bar, and not for a small change', () => {
    expect(
      names([
        [70, 85, 92, 74],
        [84, 88, 86],
        [110, 104, 111],
      ]),
    ).toEqual(['mf mf mf mf', 'mf mf mf', 'ff ff ff']);
  });
  it('reads a written level in played music', () => {
    expect(names([[100, 99, 50, 50], [50]])).toEqual(['ff ff p p', 'p']);
  });
});
