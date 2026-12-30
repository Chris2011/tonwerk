import * as alphaTab from '@coderline/alphatab';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SongFormat, TextProblem } from '@/plugin-api';
import { checkTex } from '@/plugins/builtin/alphatab/checkTex';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { tidyTex } from '@/plugins/builtin/format-alphatex/tidyTex';
import { changeOf, readText, writeText } from '@/plugins/builtin/notation-editor/songText';
import { fromScore } from '@/plugins/builtin/studio/fromScore';
import { createProject, createTrack } from '@/project/schema';
import type { InstrumentTrack, Note, Project } from '@/project/types';
import { readAbc } from '../../plugins/format-abc/src/readAbc';
import { writeAbc } from '../../plugins/format-abc/src/writeAbc';

const Q = 960;
const build = { newProject: createProject, newTrack: createTrack };
const checkAbc = (text: string) => {
  const problems: TextProblem[] = [];
  readAbc(text, build, { importer: 'x' }, (p) => problems.push(p));
  return problems;
};
const abc: SongFormat = {
  id: 'abc',
  name: 'ABC',
  extensions: ['abc'],
  read: async ({ name, data }) => readAbc(new TextDecoder().decode(data), build, { importer: 'x', fileName: name }),
  write: async (p) => ({ data: new Blob([writeAbc(projectToScore(alphaTab, p))]), extension: 'abc' }),
  text: { help: '', check: checkAbc },
};
const tex: SongFormat = {
  id: 'alphatex',
  name: 'alphaTex',
  extensions: ['atex'],
  read: async (file) => scoreToProject(await readScore(file), build, { importer: 'x', fileName: file.name }),
  write: async (p) => ({ data: new Blob([await writeProject(p, 'alphatex')]), extension: 'atex' }),
  text: { help: '', tabs: true, check: checkTex, tidy: tidyTex },
};
const note = (tick: number, durationTicks: number, pitch: number, more: Partial<Note> = {}): Note => ({
  tick,
  durationTicks,
  pitch,
  velocity: 78,
  ...more,
});
/** Played freely, a little beside the beat. */
const PLAYED = [note(12, 900, 72), note(985, 910, 74), note(1905, 1800, 76)];
function song(notes = PLAYED, startTick = 0, instrument: InstrumentTrack['instrument'] = { gmProgram: 0 }): Project {
  const project = createProject('My song');
  const track = createTrack('instrument', 'Flute') as InstrumentTrack;
  project.tracks = [{ ...track, instrument, clips: [{ id: 'c', startTick, lengthTicks: 4 * Q, notes }] }];
  return project;
}
async function change(project: Project, format: SongFormat, edit: (text: string) => string) {
  const text = await writeText(project, 'c', format);
  const edited = edit(text);
  return changeOf(project, 'c', await readText(project, text, format), await readText(project, edited, format));
}
const riff = async () => {
  const data = readFileSync('test/fixtures/guitarpro/riff.gp5');
  const file = { name: 'riff.gp5', data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer };
  const project = fromScore(scoreToProject(await readScore(file), build, { importer: 'x' }));
  (project.tracks[0] as InstrumentTrack).clips[0]!.id = 'c';
  return project;
};

describe('notes as text', () => {
  it.each([abc, tex])('$name: unchanged, or only laid out otherwise, it changes nothing', async (format) => {
    expect(await change(song(), format, (text) => text)).toEqual({});
    expect(await change(song(), format, (text) => text.replace(/\|/, '|\n\n'))).toEqual({});
    expect(await change(song(), format, (text) => `${text}\n${format === abc ? '% mine' : '// mine'}`)).toEqual({});
  });

  it('ABC: one note changed, the others keep how they were played', async () => {
    const { notes, ...rest } = await change(song(), abc, (text) => text.replace('d', 'g'));
    expect(rest).toEqual({});
    expect(notes).toEqual({ lengthTicks: 4 * Q, notes: [PLAYED[0], note(Q, Q, 79), PLAYED[2]] });
  });

  it('ABC: a held note comes back as long, and counts in the note it is written in', async () => {
    const project = song([note(0, 1.5 * Q + Q / 4, 72), note(2 * Q, Q, 74)]);
    expect(await writeText(project, 'c', abc)).toContain('L:1/16\n');
    expect((await readText(project, await writeText(project, 'c', abc), abc)).tracks[0]).toMatchObject({
      clips: [{ notes: [{ durationTicks: 1.75 * Q }, { tick: 2 * Q }] }],
    });
    expect(await writeText(song([note(0, Q, 60), note(Q, 2 * Q, 62)]), 'c', abc)).toMatch(/L:1\/4\n[^]*C D2 z \|\]/);
  });

  it('alphaTex: the hand and how a note is played stay too', async () => {
    const both = [note(5, Q, 72, { hand: 'right', articulation: 'staccato' }), note(8, Q, 40, { hand: 'left' })];
    const { notes } = await change(song(both), tex, (text) => text.replace(/C5/, 'E5'));
    expect(notes!.notes).toEqual([note(0, Q, 76, { hand: 'right', articulation: 'staccato' }), both[1]]);
  });

  it('a longer text makes the clip longer, by whole bars', async () => {
    const { notes } = await change(song(), abc, (text) => `${text}\nc |`);
    expect(notes!.lengthTicks).toBe(8 * Q);
    expect(notes!.notes.at(-1)).toMatchObject({ tick: 4 * Q, pitch: 72 });
  });

  it('title, tempo, meter and key go into the song', async () => {
    const { title, maps } = await change(song(), abc, (text) =>
      text.replace('T:My song', 'T:Other').replace('=120', '=90').replace('M:4/4', 'M:3/4').replace('K:C', 'K:G'),
    );
    expect(title).toBe('Other');
    expect(maps).toEqual({
      tempoMap: [{ tick: 0, bpm: 90 }],
      meterMap: [{ bar: 0, numerator: 3, denominator: 4 }],
      keyMap: [{ tick: 0, tonic: 7, mode: 'major' }],
    });
  });

  it('a part in the middle of a song: its times are those of the song, and what is around it stays', async () => {
    const project = song(PLAYED, 4 * Q);
    project.tempoMap = [
      { tick: 0, bpm: 100 },
      { tick: 8 * Q, bpm: 140 },
    ];
    const { maps, notes } = await change(project, abc, (text) => text.replace('=100', '=80'));
    expect(maps).toEqual({
      tempoMap: [
        { tick: 0, bpm: 100 },
        { tick: 4 * Q, bpm: 80 },
        { tick: 8 * Q, bpm: 140 },
      ],
    });
    expect(notes).toBeUndefined();
  });

  it('a tab stays a tab: one fret changed, the other bars as they were', async () => {
    const project = await riff();
    expect(await change(project, tex, (text) => text)).toEqual({});
    const before = (project.tracks[0] as InstrumentTrack).clips[0]!.tab!;
    const { tab } = await change(project, tex, (text) => text.replace('3.6', '4.6'));
    expect(tab!.measures[0]!.beats[1]!.notes[0]!.fret).toBe(4);
    expect(tab!.measures[1]).toEqual(before.measures[1]);
    expect([tab!.tuning, tab!.instrument]).toEqual([before.tuning, before.instrument]);
  });

  it.each([abc, tex])('$name: words under the notes, at the time the notes are played', async (format) => {
    const project = song();
    const voice = project.tracks[0] as InstrumentTrack;
    voice.lyrics = [
      { tick: 12, text: 'Son', line: true },
      { tick: 985, text: 'ne ' },
      { tick: 9000, text: 'later' },
    ];
    const text = await writeText(project, 'c', format);
    expect(text).toMatch(format === abc ? /\nw:Son-ne \*?\n/ : /lyrics "Son-"[^]*lyrics "ne"/);
    expect(await change(project, format, (same) => same)).toEqual({});
    const { notes, ...rest } = await change(project, format, (same) =>
      same.replace(/ne( \*)?(?=["\n])/, format === abc ? 'nig heut' : 'nig'),
    );
    expect(rest).toEqual({});
    expect(notes).toEqual({
      notes: PLAYED,
      lengthTicks: 4 * Q,
      lyrics: [
        { tick: 12, text: 'Son', line: true },
        { tick: 985, text: 'nig ' },
        ...(format === abc ? [{ tick: 1905, text: 'heut ' }] : []),
      ],
    });
  });

  it('drums keep their drums', async () => {
    const drums = [note(0, 480, 36), note(0, 480, 42), note(480, 480, 42), note(Q, Q, 38)];
    const project = song(drums, 0, { instrumentId: 'gm-drums' });
    expect(await change(project, tex, (text) => text)).toEqual({});
    expect(await change(project, abc, (text) => text)).toEqual({});
  });

  it('alphaTex is short: a line a bar, sharps in a key of sharps', async () => {
    const project = song([note(0, Q, 72), note(Q, Q, 78), note(2 * Q, 480, 74), note(2.5 * Q, 480, 76)]);
    project.keyMap = [{ tick: 0, tonic: 7, mode: 'major' }];
    const text = await writeText(project, 'c', tex);
    expect(text).toContain('  C5.4 {dy mf} F#5 D5.8 E5 r.4');
    expect(text).not.toMatch(/simile|accidentals|balance/);
  });
});

describe('what is wrong with a text, by its line', () => {
  const told = (problems: TextProblem[]) => problems.map((p) => `${p.line} ${p.text.split('.').at(-1)}${p.error ? '!' : ''}`);

  it('ABC', () => {
    const head = 'X:1\nM:4/4\nL:1/4\nK:C\n';
    expect(told(checkAbc(`${head}C D E F | G4 |`))).toEqual([]);
    expect(told(checkAbc(`${head}C D E F |\nG h2 A B |]`))).toEqual(['6 sign!']);
    expect(told(checkAbc(`${head}C | C D E F | C D E F G | C D | E4 |`))).toEqual(['5 long', '5 short']);
    expect(told(checkAbc(`${head}C D E F | G2 :| A2 | "Am c4 |`))).toEqual(['5 quote!']);
    expect(told(checkAbc(`${head}[CEG`))).toEqual(['5 chord!']);
    expect(told(checkAbc('X:1\nC D'))).toEqual(['2 header!', '2 key!']);
    expect(told(checkAbc(`${head}.C ~D !p!E {c}F | (3CDE uF D | z4 |`))).toEqual([]);
  });

  it('alphaTex', async () => {
    const of = async (text: string) => told(await checkTex(text));
    expect(await of('c4.4 d4 e4 f4 | g4.1')).toEqual([]);
    expect(await of('\\title "x"\n\\tempp 90\nc4')).toEqual(['2 command!']);
    expect(await of('c4.4\nd4.5')).toEqual(['2 value!']);
    expect(await of('1.9.4')).toEqual(['1 noString!']);
    expect(await of('c4.4 d4 e4 f4 |\nc4 d4 e4 f4 g4 |\nc4 |\nc4.1')).toEqual(['2 long', '3 short']);
    expect((await checkTex('c4.4\nd4 { zz }'))[0]).toMatchObject({ line: 2, params: { word: 'zz' } });
  });
});
