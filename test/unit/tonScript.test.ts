import * as alphaTab from '@coderline/alphatab';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SongFormat } from '@/plugin-api';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { isTonScript, parseTonScript, readTonScript } from '@/plugins/builtin/format-tonscript/readTonScript';
import { tidyTonScript, writeTonScript } from '@/plugins/builtin/format-tonscript/writeTonScript';
import { changeOf, readText, writeText } from '@/plugins/builtin/notation-editor/songText';
import { fromScore } from '@/plugins/builtin/studio/fromScore';
import { createProject, createTrack } from '@/project/schema';
import type { InstrumentTrack, Note, Project, TabTrack } from '@/project/types';

const Q = 960;
const build = { newProject: createProject, newTrack: createTrack };
const read = (text: string) => readTonScript(text, build, { importer: 'x' });
const write = (project: Project) => writeTonScript(project, async (p) => projectToScore(alphaTab, p, 'played'));
const told = (text: string) =>
  parseTonScript(text, build, { importer: 'x' }).problems.map((p) => `${p.line} ${p.text.split('.').at(-1)}${p.error ? '!' : ''}`);
const track = (project: Project, i = 0) => project.tracks[i] as InstrumentTrack;
const notes = (text: string) => track(read(text)).clips[0]!.notes;
const brief = (text: string) => notes(text).map((n) => [n.tick / Q, n.durationTicks / Q, n.pitch]);
const ton: SongFormat = {
  id: 'tonscript',
  name: 'TonScript',
  extensions: ['tonscript'],
  read: async ({ name, data }) => readTonScript(new TextDecoder().decode(data), build, { importer: 'x', fileName: name }),
  write: async (p) => ({ data: new Blob([await write(p)]), extension: 'tonscript' }),
  text: { help: '', tabs: true, check: () => [], tidy: tidyTonScript },
};
const file = async (path: string) => {
  const data = readFileSync(path);
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
  return scoreToProject(await readScore({ name: path, data: buffer }), build, { importer: 'x' });
};
/** What a song says, without ids and what a text has no word for. */
const says = (p: Project) => [
  p.title,
  p.tempoMap,
  p.meterMap,
  p.keyMap,
  p.tracks.map((t) =>
    t.kind === 'tab'
      ? [t.name, t.tuning, t.capo, t.sound, t.measures]
      : [
          t.name,
          track({ ...p, tracks: [t] }).instrument,
          track({ ...p, tracks: [t] }).clips[0]!.notes,
          track({ ...p, tracks: [t] }).lyrics,
        ],
  ),
];

describe('TonScript', () => {
  it('needs only notes: a length counts until the next', () => {
    expect(brief('c4 d e f | g2 g')).toEqual([
      [0, 1, 60],
      [1, 1, 62],
      [2, 1, 64],
      [3, 1, 65],
      [4, 2, 67],
      [6, 2, 67],
    ]);
    expect(notes("c d# eb bb b c' c, B").map((n) => n.pitch)).toEqual([60, 63, 63, 70, 71, 72, 48, 71]);
    expect(brief('c4. d8 r2')).toEqual([
      [0, 1.5, 60],
      [1.5, 0.5, 62],
    ]);
  });

  it('chords, ties over the bar, triplets and others, with or without bars', () => {
    expect(brief('(c e g)2 (c~ e)2 | c1')).toEqual([
      [0, 2, 60],
      [0, 2, 64],
      [0, 2, 67],
      [2, 6, 60],
      [2, 2, 64],
    ]);
    expect(notes('c8t d e f4').map((n) => n.tick)).toEqual([0, 320, 640, 960]);
    expect(notes('c16t5 d e f g a4').at(-1)!.tick).toBe(Q);
    expect(notes('c8t7:8 d e f g a b c4').at(-1)!.tick).toBe(4 * Q);
    // a bar line puts what follows where a bar begins
    expect(notes('c4 | d1').at(-1)!.tick).toBe(4 * Q);
    expect(notes('c2 d e f').map((n) => n.tick / Q)).toEqual([0, 2, 4, 6]);
  });

  it('the song: title, tempo, time and key, and where they change', () => {
    const song = read(
      'title: Lied // eins\nby: Ada\ntempo: 90 // slow\ntime: 3/4\nkey: F#m\n\nc4 d e | tempo=100 time=4/4 key=Bb c1 | R | c1',
    );
    expect(song).toMatchObject({
      title: 'Lied // eins',
      artist: 'Ada',
      tempoMap: [
        { tick: 0, bpm: 90 },
        { tick: 3 * Q, bpm: 100 },
      ],
      meterMap: [
        { bar: 0, numerator: 3, denominator: 4 },
        { bar: 1, numerator: 4, denominator: 4 },
      ],
      keyMap: [
        { tick: 0, tonic: 6, mode: 'minor' },
        { tick: 3 * Q, tonic: 10, mode: 'major' },
      ],
    });
    expect(track(song).clips[0]!.notes.at(-1)!.tick).toBe(11 * Q);
  });

  it('words: for the line above, a line for each verse', () => {
    const { lyrics } = track(read('c4 d~ d e |\nwords: Son-ne ist\nwords: _ zwei\nf4 g\nwords: a~b c\\-d'));
    expect(lyrics).toEqual([
      { tick: 0, text: 'Son' },
      { tick: Q, text: 'ne ' },
      { tick: Q, text: 'zwei ', verse: 2 },
      { tick: 3 * Q, text: 'ist ' },
      { tick: 4 * Q, text: 'a b ' },
      { tick: 5 * Q, text: 'c-d ' },
    ]);
  });

  it('two hands, loudness, short and bound notes', () => {
    const played = notes('right: c4* !f d_ e\nleft: c,2\nright: f\nleft: d,');
    expect(played.map((n) => [n.tick / Q, n.pitch, n.hand])).toEqual([
      [0, 48, 'left'],
      [0, 60, 'right'],
      [1, 62, 'right'],
      [2, 50, 'left'],
      [2, 64, 'right'],
      [3, 65, 'right'],
    ]);
    expect(played.map((n) => [n.velocity, n.articulation])).toContainEqual([92, 'legato']);
    expect(played[1]).toMatchObject({ velocity: 78, articulation: 'staccato' });
  });

  it('tabs with strings, techniques and two voices, drums, and several parts', () => {
    const song = read(
      'part: Lead\nfirst: 6/3h:8 6/5 (5/2 4/2)4~ (5/2 4/2b1)2 |\nsecond: r2 6/x\n\npart: Low\ntab: bass\n4/0:1\n\npart: Beat\n(kick hihat)8 hihat #70:4 snare2',
    );
    const [lead, low] = song.tracks as TabTrack[];
    expect(lead).toMatchObject({ kind: 'tab', name: 'Lead', tuning: [40, 45, 50, 55, 59, 64] });
    expect(lead!.measures[0]!.beats[0]).toEqual({
      duration: 8,
      dots: 0,
      rest: false,
      notes: [{ string: 0, fret: 3, techniques: [{ type: 'hammer' }] }],
    });
    expect(lead!.measures[0]!.beats[3]!.notes[1]!.techniques).toEqual([{ type: 'tie' }, { type: 'bend', semitones: 1 }]);
    expect(lead!.measures[0]!.second![1]!.notes[0]!.techniques).toEqual([{ type: 'dead' }]);
    expect([low!.tuning, low!.instrument]).toEqual([[28, 33, 38, 43], 'bass']);
    expect(track(song, 2)).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    expect(track(song, 2).clips[0]!.notes.map((n) => n.pitch)).toEqual([36, 42, 42, 70, 38]);
    // silent to the end of the bar
    expect((read('time: 3/4\n6/3:4 R | 6/3').tracks[0] as TabTrack).measures.map((m) => m.beats.map((b) => [b.duration, b.rest]))).toEqual([
      [
        [4, false],
        [2, true],
      ],
      [
        [4, false],
        [2, true],
      ],
    ]);
    // a bend stands behind its fret
    expect((read('3/7b1:4 3/7b').tracks[0] as TabTrack).measures[0]!.beats.map((b) => b.notes[0]?.techniques)).toEqual([
      [{ type: 'bend', semitones: 1 }],
      [{ type: 'bend', semitones: 2 }],
      undefined,
    ]);
  });

  it('tells what is wrong by its line, all of it at once', () => {
    expect(told('c4 d e f | g1')).toEqual([]);
    expect(told('c4 x e f |\nh4 c c c | c5 d')).toEqual(['1 word!', '1 short', '2 h!', '2 short', '2 length!']);
    expect(told('c4 d |\nc d e f g | c1 |')).toEqual(['1 short', '2 long']);
    expect(told('tempo: fast\ntime: 4/5\nkey: H\ntempoo: 90\nc4')).toEqual(['1 value!', '2 value!', '3 value!', '4 setting!']);
    expect(told('7/3 6/99 6/3')).toEqual(['1 string!', '1 fret!']);
    expect(told('c4 6/3 kick')).toEqual(['1 mixed!', '1 mixed!']);
    expect(told('(c e g')).toEqual(['1 chord!']);
    expect(told('c4 e g)')).toContain('1 chord!');
    expect(told('"Am c4')).toEqual(['1 quote!']);
    expect(told("c''''''''")).toEqual(['1 range!']);
    expect(told('c4\nwords: one two')).toEqual(['2 manyWords']);
    expect(told('6/3:4\nwords: one')).toEqual(['2 tabWords']);
    expect(told('// nothing\n')).toEqual(['2 empty!']);
    expect(() => read('c4 x')).toThrow('line 1: word');
  });

  it('is told from other text', () => {
    expect(isTonScript('time: 3/4\nc4 d e', build)).toBe(true);
    expect(isTonScript('time: 3/4\nWe went home', build)).toBe(false);
    expect(isTonScript('c4 d e', build)).toBe(false);
  });

  it.each([
    'test/fixtures/guitarpro/riff.gp',
    'test/fixtures/guitarpro/riff.gp5',
    'test/fixtures/alphatex/band.atex',
    'test/fixtures/musicxml/melody.musicxml',
  ])('written and read again: %s', async (path) => {
    const once = read(await write(await file(path)));
    const text = await write(once);
    expect(told(text)).toEqual([]);
    expect(says(read(text))).toEqual(says(once));
    expect(once.tracks.length).toBeGreaterThan(0);
  });
  it('a tab keeps all a text can say', async () => {
    const tab = await file('test/fixtures/guitarpro/riff.gp');
    expect(says(read(await write(tab)))).toEqual(says(tab));
  });
});

describe('TonScript in the editor', () => {
  const note = (tick: number, durationTicks: number, pitch: number, more: Partial<Note> = {}): Note => ({
    tick,
    durationTicks,
    pitch,
    velocity: 78,
    ...more,
  });
  const PLAYED = [note(12, 900, 72), note(985, 910, 74), note(1905, 1800, 76)];
  const song = (own = PLAYED, instrument: InstrumentTrack['instrument'] = { gmProgram: 5 }) => {
    const project = createProject('My song');
    project.tracks = [
      {
        ...(createTrack('instrument', 'Flute') as InstrumentTrack),
        instrument,
        clips: [{ id: 'c', startTick: 0, lengthTicks: 4 * Q, notes: own }],
      },
    ];
    return project;
  };
  const change = async (project: Project, edit: (text: string) => string) => {
    const text = await writeText(project, 'c', ton);
    return changeOf(project, 'c', await readText(project, text, ton), await readText(project, edit(text), ton));
  };

  it('is short, and takes over only what changes', async () => {
    const project = song();
    track(project).lyrics = [
      { tick: 12, text: 'Son' },
      { tick: 985, text: 'ne ' },
      { tick: 985, text: 'da ', verse: 2 },
    ];
    expect(await writeText(project, 'c', ton)).toBe(
      "title: My song\ntempo: 120\ntime: 4/4\nkey: C\n\nc'4 d' e'4.~ e'16 r |\nwords: Son-ne\nwords: _ da\n",
    );
    expect(await change(project, (text) => text)).toEqual({});
    const { notes: own, ...rest } = await change(project, (text) => text.replace("d'", "g'"));
    expect(rest).toEqual({});
    expect(own!.notes).toEqual([PLAYED[0], note(Q, Q, 79), PLAYED[2]]);
  });

  it('an empty clip can be begun, and emptied again', async () => {
    expect(await writeText(song([]), 'c', ton)).toMatch(/\n\nR \|\n$/);
    expect((await change(song([]), (text) => text.replace('R', 'c4 d'))).notes!.notes.map((n) => n.pitch)).toEqual([60, 62]);
    expect((await change(song(), (text) => text.replace(/c'4.*\|/, 'R |'))).notes!.notes).toEqual([]);
  });

  it('both hands, triplets, loudness and drums', async () => {
    const both = [
      ...[0, 320, 640].map((t, i) => note(t, 320, 72 + i, { hand: 'right' as const, velocity: 106 })),
      note(Q, Q, 76, { hand: 'right', articulation: 'staccato', velocity: 106 }),
      note(0, 2 * Q, 40, { hand: 'left' }),
    ];
    const text = await writeText(song(both), 'c', ton);
    expect(text).toContain("right: !ff c'8t c#' d' e'4*");
    expect(text).toMatch(/\nleft: .*e,,2/);
    expect(told(text)).toEqual([]);
    expect(await change(song(both), (own) => own)).toEqual({});
    const drums = song([note(0, 480, 36), note(0, 480, 42), note(480, 480, 42), note(Q, Q, 38), note(2 * Q, Q, 81)], {
      instrumentId: 'gm-drums',
    });
    expect(await writeText(drums, 'c', ton)).toMatch(/\(kick hihat\)8 hihat snare4 #81/);
    expect(await change(drums, (own) => own)).toEqual({});
  });

  it('a tab stays one, with its capo and what stands in the other bars', async () => {
    const project = fromScore(await file('test/fixtures/guitarpro/riff.gp5'));
    const clip = track(project).clips[0]!;
    clip.id = 'c';
    clip.tab!.capo = 2;
    clip.notes.forEach((n) => (n.pitch += 2));
    expect(await writeText(project, 'c', ton)).toMatch(/\ntab: guitar\ncapo: 2\n/);
    expect(await change(project, (own) => own)).toEqual({});
    const { tab } = await change(project, (own) => own.replace('6/3', '6/4'));
    expect(tab!.capo).toBe(2);
    expect(tab!.measures.slice(1)).toEqual(clip.tab!.measures.slice(1));
    expect(tab!.measures[0]).not.toEqual(clip.tab!.measures[0]);
  });
});
