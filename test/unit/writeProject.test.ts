import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { readMidi } from '@/plugins/builtin/format-midi/readMidi';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';
import { zip } from '@/shared/zip';

const build = { newProject: createProject, newTrack: createTrack };
const bytes = (path: string) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};
const read = async (name: string, data: ArrayBuffer) => scoreToProject(await readScore({ name, data }), build, { importer: 'test' });
const tabOf = (project: Project) => project.tracks.find((t) => t.kind === 'tab');
const buffer = (written: Uint8Array<ArrayBuffer>) => written.buffer.slice(written.byteOffset, written.byteOffset + written.byteLength);

describe('songs written by alphaTab (save as)', () => {
  it('Guitar Pro 5 → GP7 → read again: the same title, tempo, tuning, bars, strings and frets', async () => {
    const original = await read('riff.gp5', bytes('test/fixtures/guitarpro/riff.gp5'));
    const again = await read('riff.gp', buffer(await writeProject(original, 'gp7')));
    expect([again.title, again.tempoMap[0]!.bpm]).toEqual([original.title, original.tempoMap[0]!.bpm]);
    const [before, after] = [tabOf(original)!, tabOf(again)!];
    expect(after.tuning).toEqual(before.tuning);
    expect(after.measures).toEqual(before.measures);
  });

  it.each([
    ['gp5', 'riff.gp5'],
    ['gpx', 'riff.gpx'],
  ] as const)('Guitar Pro 5 → %s (own writer) → read again: tuning, bars, strings, frets and techniques', async (as, name) => {
    const original = await read('riff.gp5', bytes('test/fixtures/guitarpro/riff.gp5'));
    const again = await read(name, buffer(await writeProject(original, as)));
    expect([again.title, again.tempoMap[0]!.bpm]).toEqual([original.title, original.tempoMap[0]!.bpm]);
    expect(tabOf(again)!.tuning).toEqual(tabOf(original)!.tuning);
    expect(tabOf(again)!.measures).toEqual(tabOf(original)!.measures);
  });

  it('GP5 keeps notes without tab, drums, chords, tempo, meter and key changes', async () => {
    const project = createProject('Band');
    project.tempoMap = [
      { tick: 0, bpm: 100 },
      { tick: 3840, bpm: 140 },
    ];
    project.meterMap = [
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 1, numerator: 3, denominator: 4 },
    ];
    project.keyMap = [{ tick: 0, tonic: 2, mode: 'major' }];
    project.chords = [{ tick: 0, chord: 'D' }];
    const note = (tick: number, pitch: number) => ({ tick, durationTicks: 960, pitch, velocity: 90 });
    const piano = createTrack('instrument', 'Piano');
    const kit = createTrack('instrument', 'Drums');
    project.tracks = [
      {
        ...piano,
        kind: 'instrument',
        instrument: { gmProgram: 0 },
        clips: [
          { id: 'p', startTick: 0, lengthTicks: 6720, notes: [note(0, 62), note(0, 66), note(0, 69), note(960, 30), note(3840, 74)] },
        ],
      },
      {
        ...kit,
        kind: 'instrument',
        instrument: { instrumentId: 'gm-drums' },
        clips: [{ id: 'd', startTick: 0, lengthTicks: 3840, notes: [note(0, 36), note(0, 42), note(960, 38)] }],
      },
    ] as Project['tracks'];
    const again = await read('band.gp5', buffer(await writeProject(project, 'gp5')));
    expect(again.tempoMap.map((t) => t.bpm)).toEqual([100, 140]);
    expect(again.meterMap.map((m) => [m.bar, m.numerator])).toEqual([
      [0, 4],
      [1, 3],
    ]);
    expect(again.keyMap[0]).toMatchObject({ tonic: 2, mode: 'major' });
    const pitches = (t: Project['tracks'][number]) =>
      t.kind === 'instrument'
        ? t.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.pitch])).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!)
        : [];
    // In Guitar Pro every part is on strings: the piano comes back as a tab of seven strings, each note on one.
    const tab = again.tracks[0]!;
    expect(tab.kind).toBe('tab');
    const sounding =
      tab.kind === 'tab'
        ? tab.measures.map((m) => m.beats.flatMap((b) => b.notes.map((n) => tab.tuning[n.string]! + n.fret).sort((x, y) => x - y)))
        : [];
    expect(sounding).toEqual([[62, 66, 69, 30], [74]]);
    expect(tab.kind === 'tab' && tab.measures[0]!.beats[0]!.chord).toBe('D');
    expect(again.tracks[1]).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    expect(pitches(again.tracks[1]!)).toEqual([
      [0, 36],
      [0, 42],
      [960, 38],
    ]);
  });

  it('GP5 keeps a drum tied under another one on its own string', async () => {
    const project = createProject('Tie');
    const kit = createTrack('instrument', 'Drums');
    const note = (tick: number, pitch: number, durationTicks: number) => ({ tick, durationTicks, pitch, velocity: 90 });
    // the snare lasts a quarter, the hi-hat an eighth: in eighths, the snare is tied over the second one
    project.tracks = [
      {
        ...kit,
        kind: 'instrument',
        instrument: { instrumentId: 'gm-drums' },
        clips: [{ id: 'd', startTick: 0, lengthTicks: 3840, notes: [note(0, 38, 960), note(0, 42, 480)] }],
      },
    ] as Project['tracks'];
    const score = await readScore({ name: 'tie.gp5', data: buffer(await writeProject(project, 'gp5')) });
    const [first, second] = score.tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats;
    const snare = first!.notes.find((n) => n.realValue === 38)!;
    // in Guitar Pro a tie belongs to its string: the tied snare is on the snare's string, not the hi-hat's
    // (alphaTab's own reader links drum ties by the wrong note – so the strings are checked, not alphaTab's link)
    expect(second!.notes.map((n) => [n.realValue, n.string, n.isTieDestination])).toEqual([[38, snare.string, true]]);
  });

  it('alphaTex out is alphaTex in', async () => {
    const original = await read('riff.atex', bytes('test/fixtures/alphatex/riff.atex'));
    const again = await read('riff.atex', buffer(await writeProject(original, 'alphatex')));
    expect(tabOf(again)!.measures).toEqual(tabOf(original)!.measures);
  });

  it('MIDI out: the notes of the riff come back from our own reader, on the right pitches', async () => {
    const original = readMidi(bytes('test/fixtures/midi/riff.mid'), build, { importer: 'test', fileName: 'riff.mid' });
    const again = readMidi(buffer(await writeProject(original, 'midi')), build, { importer: 'test', fileName: 'riff.mid' });
    const pitches = (p: Project) =>
      p.tracks.flatMap((t) => (t.kind === 'instrument' ? t.clips.flatMap((c) => c.notes.map((n) => n.pitch)) : []));
    expect(pitches(again)).toEqual(pitches(original));
    expect(again.tempoMap[0]!.bpm).toBe(96);
  });

  describe('MusicXML (own writer)', () => {
    const notesOf = (p: Project) =>
      p.tracks.flatMap((t) =>
        t.kind === 'instrument' ? t.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch])) : [],
      );
    const frets = (p: Project) =>
      tabOf(p)!.measures.map((m) => m.beats.map((b) => [b.duration, b.dots, b.notes.map((n) => [n.string, n.fret])]));

    it('a melody comes back with its notes, title and tempo', async () => {
      const original = await read('melody.musicxml', bytes('test/fixtures/musicxml/melody.musicxml'));
      const again = await read('melody.musicxml', buffer(await writeProject(original, 'musicxml')));
      expect([again.title, again.tempoMap[0]!.bpm]).toEqual([original.title, original.tempoMap[0]!.bpm]);
      expect(notesOf(again)).toEqual(notesOf(original));
    });

    it('a Guitar Pro tab comes back as a tab: tuning, strings and frets', async () => {
      const original = await read('riff.gp5', bytes('test/fixtures/guitarpro/riff.gp5'));
      const written = await writeProject(original, 'musicxml');
      // the TAB clef makes it a tab in notation programs too (MuseScore draws strings and frets from it)
      expect(new TextDecoder().decode(written)).toContain('<clef><sign>TAB</sign><line>5</line></clef>');
      const again = await read('riff.musicxml', buffer(written));
      expect(tabOf(again)!.tuning).toEqual(tabOf(original)!.tuning);
      expect(frets(again)).toEqual(frets(original));
    });

    it('drums, words and the song’s chords', async () => {
      const project = createProject('Band');
      project.chords = [
        { tick: 0, chord: 'Am7' },
        { tick: 1920, chord: 'C/Bb' },
      ];
      const voice = createTrack('instrument', 'Voice');
      const drums = createTrack('instrument', 'Drums');
      const note = (tick: number, pitch: number) => ({ tick, durationTicks: 960, pitch, velocity: 90 });
      project.tracks = [
        {
          ...voice,
          kind: 'instrument',
          instrument: { gmProgram: 53 },
          lyrics: [
            { tick: 0, text: 'Hel' },
            { tick: 960, text: 'lo ' },
          ],
          clips: [{ id: 'v', startTick: 0, lengthTicks: 3840, notes: [note(0, 69), note(960, 72), note(1920, 67)] }],
        },
        {
          ...drums,
          kind: 'instrument',
          instrument: { instrumentId: 'gm-drums' },
          clips: [{ id: 'd', startTick: 0, lengthTicks: 3840, notes: [note(0, 36), note(960, 38), note(0, 42)] }],
        },
      ] as Project['tracks'];
      const xml = new TextDecoder().decode(await writeProject(project, 'musicxml'));
      expect(xml).toContain('<syllabic>begin</syllabic><text>Hel</text>');
      expect(xml).toContain('<syllabic>end</syllabic><text>lo</text>');
      expect(xml).toContain('<kind text="m7">minor-seventh</kind>');
      expect(xml).toContain('<bass><bass-step>B</bass-step><bass-alter>-1</bass-alter></bass>');
      // drums are no strings, even where alphaTab gives their staff some
      expect(xml).not.toContain('<staff-details>');
      const again = await read('band.musicxml', new TextEncoder().encode(xml).buffer as ArrayBuffer);
      const packed = await zip([
        { name: 'META-INF/container.xml', data: new Blob(['<container><rootfiles><rootfile full-path="a.xml"/></rootfiles></container>']) },
        { name: 'a.xml', data: new Blob([xml]) },
      ]);
      for (const song of [again, await read('band.mxl', await packed.arrayBuffer())]) {
        expect(song.chords).toEqual(project.chords);
        expect(song.tracks[0]).toMatchObject({
          lyrics: [
            { tick: 0, text: 'Hel' },
            { tick: 960, text: 'lo ' },
          ],
        });
      }
      const [, kit] = again.tracks;
      expect(kit).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
      expect(
        notesOf({ ...again, tracks: [kit!] })
          .map(([tick, , pitch]) => [tick, pitch])
          .sort(),
      ).toEqual(
        [
          [0, 36],
          [0, 42],
          [960, 38],
        ].sort(),
      );
    });
  });
});
