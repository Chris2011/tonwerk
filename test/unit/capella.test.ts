import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { createProject, createTrack } from '@/project/schema';

// morning.capx: written by hand after the CapXML elements alphaTab reads, not saved by capella itself.
it('a capella score: title, tempo, meter, both parts at the right pitch and time, a dotted note, a rest, the words', async () => {
  const data = new Uint8Array(readFileSync('test/fixtures/capella/morning.capx')).buffer;
  const score = await readScore({ name: 'morning.capx', data });
  const project = scoreToProject(score, { newProject: createProject, newTrack: createTrack }, { importer: 'format-capella' });
  expect(project).toMatchObject({ title: 'Morning Light', tempoMap: [{ tick: 0, bpm: 88 }], meterMap: [{ numerator: 4, denominator: 4 }] });
  const parts = project.tracks.map((track) => (track.kind === 'instrument' ? track : undefined));
  expect(parts.map((part) => part?.name)).toEqual(['Voice', 'Piano']);
  const notes = parts.map((part) => part!.clips.flatMap((clip) => clip.notes.map((n) => [clip.startTick + n.tick, n.pitch])));
  expect(notes[0]).toEqual([
    [0, 67],
    [960, 66],
    [1920, 62],
    [3840, 64],
    [5280, 66],
    [5760, 67],
  ]);
  expect(notes[1]).toEqual([
    [0, 43],
    [0, 47],
    [1920, 38],
    [1920, 42],
    [3840, 36],
    [3840, 40],
    [6720, 43],
  ]);
  expect(parts[0]!.lyrics?.map((l) => l.text).join('|')).toBe('Mor|ning |light |on |the |hill ');
});
