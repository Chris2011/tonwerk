import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { readAbc } from '../../plugins/format-abc/src/readAbc';
import { writeAbc } from '../../plugins/format-abc/src/writeAbc';
import { readLilyPond } from '../../plugins/format-lilypond/src/readLilyPond';
import { checkLilyPond } from '../../plugins/format-lilypond/src/checkLilyPond';
import { tidyLilyPond } from '../../plugins/format-lilypond/src/tidyLilyPond';
import { writeLilyPond } from '../../plugins/format-lilypond/src/writeLilyPond';
import { readMei } from '../../plugins/format-mei/src/readMei';
import { writeMei } from '../../plugins/format-mei/src/writeMei';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { writeMscx, writeMscz } from '@/plugins/builtin/format-musescore/writeMuseScore';
import { targetsOf } from '@/plugins/builtin/play-along/engine/targets';
import { createProject, createTrack } from '@/project/schema';
import { playedTab } from '@/project/tab';
import { timelineOf } from '@/project/timeline';
import { PPQ, type InstrumentTrack, type Project, type TabBeat, type TabTrack } from '@/project/types';
import { withDottedAttributes } from '../fixtures/dottedAttributes';

withDottedAttributes();

const build = { newProject: createProject, newTrack: createTrack };
const source = { importer: 'test' };
const beat = (duration: TabBeat['duration'], string: number, fret: number, extra: Partial<TabBeat> = {}): TabBeat => ({
  duration,
  dots: 0,
  rest: false,
  notes: [{ string, fret }],
  ...extra,
});
const triplet = { tuplet: [3, 2] as [number, number] };
const silence = (duration: TabBeat['duration']): TabBeat => ({ duration, dots: 0, rest: true, notes: [] });
/** A melody over a bass that holds: the second bar has none, in the third it comes in late and is tied on. */
const MEASURES: TabTrack['measures'] = [
  { beats: [beat(4, 5, 0), beat(4, 5, 2), beat(4, 5, 3), beat(4, 5, 2)], second: [beat(2, 0, 0), beat(2, 1, 0)] },
  { beats: [beat(1, 4, 1)] },
  {
    beats: [beat(2, 5, 0), ...[0, 1, 3].map((fret) => beat(8, 4, fret, triplet)), beat(4, 4, 0)],
    second: [silence(2), beat(2, 0, 3)],
  },
  {
    beats: [beat(1, 5, 0)],
    second: [beat(4, 0, 3, { notes: [{ string: 0, fret: 3, techniques: [{ type: 'tie' }] }] }), beat(4, 1, 2), beat(2, 0, 0)],
  },
];
function song(): Project {
  const project = createProject('Two voices');
  const track = createTrack('tab', 'Guitar') as TabTrack;
  project.tracks = [{ ...track, tuning: [40, 45, 50, 55, 59, 64], sound: { gmProgram: 25 }, measures: structuredClone(MEASURES) }];
  return project;
}
const tabTrack = (project: Project) => project.tracks[0] as TabTrack;
/** What sounds: start, length, pitch. */
const heard = (project: Project) => {
  const track = project.tracks[0]!;
  const notes =
    track.kind === 'tab'
      ? playedTab(track, timelineOf(project), 0, PPQ).notes
      : (track as InstrumentTrack).clips.flatMap((c) => c.notes.map((n) => ({ ...n, tick: n.tick + c.startTick })));
  return notes.map((n) => `${n.tick}+${n.durationTicks} ${n.pitch}`).sort();
};
const score = () => projectToScore(alphaTab, song());

describe('a second voice in a tab', () => {
  it('sounds with the first, a tie only within its voice', () => {
    const notes = heard(song());
    expect(notes).toContain('0+1920 40');
    expect(notes).toContain('1920+1920 45');
    // tied from the third bar into the fourth
    expect(notes).toContain('9600+2880 43');
    expect(notes).toHaveLength(16);
  });

  it('is played along: notes at one time are one chord', () => {
    const project = song();
    const targets = targetsOf(project, project.tracks[0]!.id);
    expect(targets.map((t) => (t.kind === 'chord' ? t.pitches.join('+') : t.kind === 'note' && String(t.pitch)))).toEqual([
      '40+64',
      '66',
      '45+67',
      '66',
      '60',
      '64',
      '43+59',
      '60',
      '62',
      '59',
      '64',
      '47',
      '40',
    ]);
  });

  for (const format of ['gp7', 'gpx', 'gp5', 'musicxml', 'alphatex'] as const) {
    it(`comes back from ${format}`, async () => {
      const data = (await writeProject(song(), format)).slice().buffer as ArrayBuffer;
      const back = scoreToProject(await readScore({ name: `song.${format}`, data }), build, source);
      expect(tabTrack(back).measures).toEqual(MEASURES);
    });
  }

  it('comes back from MuseScore', async () => {
    const mscz = await writeMscz(writeMscx(alphaTab, score()));
    const back = await readMuseScore(await mscz.arrayBuffer(), build, source);
    expect(tabTrack(back).measures).toEqual(MEASURES);
  });

  it('comes back from LilyPond', () => {
    const text = writeLilyPond(score());
    const back = readLilyPond(text, build, source);
    const short = tidyLilyPond(text);
    expect(readLilyPond(short, build, source).tracks[0]).toMatchObject({ kind: 'tab', measures: (back.tracks[0] as TabTrack).measures });
    expect(checkLilyPond(short)).toEqual([]);
    expect(tabTrack(back).measures).toEqual(MEASURES);
  });

  it('comes back from ABC and MEI as notes', () => {
    expect(heard(readAbc(writeAbc(score()), build, source))).toEqual(heard(song()));
    expect(heard(readMei(writeMei(score()), build, source))).toEqual(heard(song()));
  });
});
