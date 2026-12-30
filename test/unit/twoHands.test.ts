import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { writeMscx, writeMscz } from '@/plugins/builtin/format-musescore/writeMuseScore';
import { readAbc } from '../../plugins/format-abc/src/readAbc';
import { writeAbc } from '../../plugins/format-abc/src/writeAbc';
import { readLilyPond } from '../../plugins/format-lilypond/src/readLilyPond';
import { writeLilyPond } from '../../plugins/format-lilypond/src/writeLilyPond';
import { readMei } from '../../plugins/format-mei/src/readMei';
import { writeMei } from '../../plugins/format-mei/src/writeMei';
import { twoHands } from '@/project/hands';
import { createProject, createTrack } from '@/project/schema';
import type { InstrumentTrack, Note, Project } from '@/project/types';
import { withDottedAttributes } from '../fixtures/dottedAttributes';

withDottedAttributes();

const Q = 960;
const build = { newProject: createProject, newTrack: createTrack };
const note = (tick: number, durationTicks: number, pitch: number, hand?: Note['hand']): Note => ({
  tick,
  durationTicks,
  pitch,
  velocity: 78,
  ...(hand && { hand }),
});
/** The left hand holds a bass below the tune and reaches over it once. */
const NOTES = [
  note(0, Q, 72, 'right'),
  note(Q, Q, 74, 'right'),
  note(2 * Q, 2 * Q, 57, 'right'),
  note(4 * Q, 4 * Q, 76, 'right'),
  note(0, 4 * Q, 48, 'left'),
  note(4 * Q, 2 * Q, 43, 'left'),
  note(6 * Q, 2 * Q, 79, 'left'),
];
function piano(notes: Note[], gmProgram = 0): Project {
  const project = createProject('Piano');
  const track = createTrack('instrument', 'Piano') as InstrumentTrack;
  project.chords = [{ tick: 0, chord: 'C' }];
  project.tracks = [{ ...track, instrument: { gmProgram }, clips: [{ id: 'p', startTick: 0, lengthTicks: 8 * Q, notes }] }];
  return project;
}
const track = (project: Project) => project.tracks[0] as InstrumentTrack;
const played = (project: Project) =>
  track(project)
    .clips.flatMap((c) => c.notes)
    .map((n) => `${n.hand} ${n.tick / Q}+${n.durationTicks / Q} ${n.pitch}`)
    .sort();
const staves = (project: Project, hands?: 'played' | 'always') =>
  projectToScore(alphaTab, project, hands).tracks[0]!.staves.map((staff) => ({
    clef: staff.bars[0]!.clef,
    beats: staff.bars.flatMap((bar) => bar.voices[0]!.beats.map((b) => b.notes.map((n) => n.realValue).join())),
  }));

describe('a piano on two staves', () => {
  it('each hand has its staff, clef and lengths', () => {
    expect(staves(piano(NOTES), 'played')).toEqual([
      { clef: alphaTab.model.Clef.G2, beats: ['72', '74', '57', '76'] },
      { clef: alphaTab.model.Clef.F4, beats: ['48', '43', '79'] },
    ]);
    expect(staves(piano(NOTES))).toHaveLength(1);
  });

  it('two hands: as written, or a piano played high and low', () => {
    const says = (notes: Note[], program?: number) => twoHands(track(piano(notes, program)));
    expect(says([note(0, Q, 72), note(0, Q, 40)])).toBe(true);
    expect(says([note(0, Q, 72), note(0, Q, 40)], 40)).toBe(false);
    // a tune that dips below middle C
    expect(says([note(0, Q, 72), note(Q, Q, 57)])).toBe(false);
    expect(says([note(0, Q, 72, 'right'), note(Q, Q, 40, 'right')])).toBe(false);
    // an organ whose file says so
    expect(says([note(0, Q, 72, 'left'), note(0, Q, 76, 'right')], 19)).toBe(true);
    expect(staves(piano([]), 'always')).toHaveLength(2);
    expect(staves(piano([], 40), 'always')).toHaveLength(1);
  });

  it.each(['musicxml', 'gp7', 'gpx', 'alphatex'] as const)('%s keeps both hands', async (as) => {
    const data = (await writeProject(piano(NOTES), as)).buffer;
    const name = { musicxml: 'p.musicxml', gp7: 'p.gp', gpx: 'p.gpx', alphatex: 'p.alphatex' }[as];
    const again = scoreToProject(await readScore({ name, data }), build, { importer: 'test' });
    expect(played(again)).toEqual(played(piano(NOTES)));
    expect(again.chords).toEqual([{ tick: 0, chord: 'C' }]);
  });

  it('MuseScore keeps both hands', async () => {
    const mscz = await writeMscz(writeMscx(alphaTab, projectToScore(alphaTab, piano(NOTES), 'played')));
    const again = await readMuseScore(await mscz.arrayBuffer(), build, { importer: 'test' });
    expect(played(again)).toEqual(played(piano(NOTES)));
  });

  describe.each([
    ['ABC', writeAbc, readAbc],
    ['LilyPond', writeLilyPond, readLilyPond],
    ['MEI', writeMei, readMei],
  ] as const)('%s', (_, write, read) => {
    const again = (project: Project) => read(write(projectToScore(alphaTab, project, 'played')), build, { importer: 'test' });

    it('keeps both hands, beside other parts too', () => {
      const project = piano(NOTES);
      project.tracks.unshift({ ...track(piano([note(0, 8 * Q, 64)], 40)), name: 'Violin' });
      const copy = again(project);
      expect(copy.tracks.map((t) => t.name)).toEqual(['Violin', 'Piano']);
      expect(played({ ...copy, tracks: copy.tracks.slice(1) })).toEqual(played(piano(NOTES)));
      expect((copy.tracks[0] as InstrumentTrack).clips[0]!.notes[0]).not.toHaveProperty('hand');
      expect(copy.tracks.map((t) => (t as InstrumentTrack).instrument)).toEqual([{ gmProgram: 40 }, { gmProgram: 0 }]);
    });

    it('keeps words and chords while only the left hand plays, and a change of meter', () => {
      const project = piano([note(0, 2 * Q, 48, 'left'), note(2 * Q, 2 * Q, 72, 'right'), note(4 * Q, 3 * Q, 50, 'left')]);
      track(project).lyrics = [
        { tick: 0, text: 'low ' },
        { tick: 2 * Q, text: 'high ' },
      ];
      project.chords = [
        { tick: 0, chord: 'C' },
        { tick: 2 * Q, chord: 'F' },
      ];
      project.meterMap = [
        { bar: 0, numerator: 4, denominator: 4 },
        { bar: 1, numerator: 3, denominator: 4 },
      ];
      const copy = again(project);
      expect(played(copy)).toEqual(played(project));
      expect(track(copy).lyrics).toEqual(track(project).lyrics);
      expect(copy.chords).toEqual(project.chords);
      expect(copy.meterMap).toEqual(project.meterMap);
    });
  });

  it('a brace round two instruments joins nothing', () => {
    const abc = (second: string) =>
      readAbc(`X:1\n%%score {1 2}\nV:1 name="Violin I"\nV:2${second}\nK:C\nV:1\nC4|]\nV:2\nE4|]\n`, build, { importer: 'test' });
    expect(abc(' name="Violin II"').tracks).toHaveLength(2);
    expect(abc('').tracks).toHaveLength(1);
  });

  it('ABC finds no wrong bar in the second hand of a song that changes its meter', () => {
    const project = piano([note(0, 4 * Q, 72), note(0, 4 * Q, 40), note(4 * Q, 3 * Q, 72), note(4 * Q, 3 * Q, 40)]);
    project.meterMap.push({ bar: 1, numerator: 3, denominator: 4 });
    const problems: unknown[] = [];
    readAbc(writeAbc(projectToScore(alphaTab, project, 'played')), build, { importer: 'test' }, (p) => problems.push(p));
    expect(problems).toEqual([]);
  });

  it('GP5 has one staff, and loses no note', async () => {
    const data = (await writeProject(piano(NOTES), 'gp5')).buffer;
    const score = await readScore({ name: 'p.gp5', data });
    const pitches = score.tracks[0]!.staves[0]!.bars.flatMap((b) => b.voices.flatMap((v) => v.beats.flatMap((x) => x.notes)));
    expect(new Set(pitches.map((n) => n.realValue))).toEqual(new Set(NOTES.map((n) => n.pitch)));
  });
});
