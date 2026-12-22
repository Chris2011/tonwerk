import { readFileSync } from 'node:fs';
import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { INSTRUMENTS } from '../../plugins/format-lilypond/src/names';
import { isLilyPond, readLilyPond } from '../../plugins/format-lilypond/src/readLilyPond';
import { writeLilyPond } from '../../plugins/format-lilypond/src/writeLilyPond';
import { readTuxGuitar } from '../../plugins/format-tuxguitar/src/readTuxGuitar';
import { projectToScore } from '@/plugins/builtin/alphatab/projectToScore';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { createProject, createTrack } from '@/project/schema';
import type { Project } from '@/project/types';

// fx.ly and band.ly: TuxGuitar 2.0 wrote them from our own fx.tg and band.tg.
const build = { newProject: createProject, newTrack: createTrack };
const bytes = (path: string) => {
  const data = readFileSync(path);
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
};
const read = (text: string) => readLilyPond(text, build, { importer: 'format-lilypond', fileName: 'x.ly' });
const fixture = (name: string) => read(readFileSync(`test/fixtures/lilypond/${name}.ly`, 'utf8'));
const tux = (name: string) => readTuxGuitar(bytes(`test/fixtures/tuxguitar/${name}.tg`), build, { importer: 'x' });
const notesOf = (track: Project['tracks'][number] | undefined) =>
  track?.kind === 'instrument' ? track.clips.flatMap((c) => c.notes.map((n) => [c.startTick + n.tick, n.durationTicks, n.pitch])) : [];
const notes = (text: string) => notesOf(read(text).tracks[0]);
const pitches = (text: string) => notes(text).map((n) => n[2]);
const words = (p: Project) => p.tracks.flatMap((t) => (t.kind === 'instrument' ? (t.lyrics ?? []).map((l) => [l.tick, l.text]) : []));
const tabOf = (p: Project) => {
  const tab = p.tracks.find((t) => t.kind === 'tab');
  return tab?.kind === 'tab' ? tab : undefined;
};
const frets = (p: Project) =>
  tabOf(p)!.measures.map((m) => m.beats.map((b) => [b.duration, b.dots, b.rest, b.notes.map((n) => [n.string, n.fret])]));

describe('LilyPond files', () => {
  it('a tab TuxGuitar wrote is the tab it was written from', async () => {
    const [ly, tg] = [fixture('fx'), await tux('fx')];
    expect([ly.title, ly.tracks.length, ly.tempoMap, ly.meterMap, ly.keyMap]).toEqual([tg.title, 1, tg.tempoMap, tg.meterMap, tg.keyMap]);
    expect(tabOf(ly)!.tuning).toEqual(tabOf(tg)!.tuning);
    expect(frets(ly)).toEqual(frets(tg));
    const types = tabOf(ly)!.measures.flatMap((m) =>
      m.beats.flatMap((b) => b.notes.flatMap((n) => (n.techniques ?? []).map((t) => t.type))),
    );
    expect(new Set(types)).toEqual(new Set(['slide', 'palmMute', 'harmonic', 'tie']));
  });

  it('a band TuxGuitar wrote as three scores is one song of three parts', async () => {
    const [ly, tg] = [fixture('band'), await tux('band')];
    expect([ly.tempoMap, ly.meterMap, ly.keyMap]).toEqual([tg.tempoMap, tg.meterMap, tg.keyMap]);
    expect(ly.tracks.map((t) => t.name)).toEqual(['Voice', 'Piano', 'Drums']);
    expect(ly.tracks[2]).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    ly.tracks.forEach((t, i) => expect(notesOf(t)).toEqual(notesOf(tg.tracks[i])));
  });

  it('written and read again, a band keeps everything', async () => {
    const original = await readMuseScore(bytes('test/fixtures/musescore/band.mscz'), build, { importer: 'x' });
    const again = read(writeLilyPond(projectToScore(alphaTab, original)));
    for (const key of ['title', 'artist', 'tempoMap', 'meterMap', 'keyMap', 'chords'] as const) {
      expect(again[key]).toEqual(original[key]);
    }
    expect(words(again)).toEqual(words(original));
    original.tracks.forEach((t, i) => {
      expect(again.tracks[i]).toMatchObject({ name: t.name, instrument: t.kind === 'instrument' ? t.instrument : {} });
      expect(notesOf(again.tracks[i])).toEqual(notesOf(t));
    });
  });

  it('written and read again, a tab keeps strings and frets; the capo becomes the tuning', async () => {
    const original = await tux('fx');
    const again = read(writeLilyPond(projectToScore(alphaTab, original)));
    expect(frets(again)).toEqual(frets(original));
    expect(tabOf(again)).toMatchObject({ tuning: tabOf(original)!.tuning.map((s) => s + 2), capo: 0, sound: { gmProgram: 29 } });
  });

  it('octaves: absolute, relative – the nearest, chords by their first note –, fixed', () => {
    expect(pitches("{ c c' c, }")).toEqual([48, 60, 36]);
    expect(pitches("\\relative c' { c g' c b, <c e g> d' }")).toEqual([60, 67, 72, 59, 60, 64, 67, 74]);
    expect(pitches("\\relative { c'4 b }")).toEqual([60, 59]);
    expect(pitches("\\fixed c' { c g d' }")).toEqual([60, 67, 74]);
  });

  it('names: Dutch, English, German; transposed', () => {
    expect(pitches("{ cis' es' as' bes' eis' }")).toEqual([61, 63, 68, 70, 65]);
    expect(pitches("\\language \"english\" { cs' ef' bf' fss' g-flat' }")).toEqual([61, 63, 70, 67, 66]);
    expect(pitches("\\include \"deutsch.ly\" { b' h' his' }")).toEqual([70, 71, 72]);
    const moved = read("\\transpose c d { \\key c \\major c'4 }");
    expect([notesOf(moved.tracks[0])[0]![2], moved.keyMap[0]]).toEqual([62, { tick: 0, tonic: 2, mode: 'major' }]);
    expect(() => read('\\include "italiano.ly" { do re mi }')).toThrow('italiano');
    expect(() => read('{ c4 do4 }')).toThrow('"do" is no note');
  });

  it('lengths: kept, dotted, tuplets, scaled rests, ties, repeats, a note again by its length', () => {
    expect(notes("{ c'4. d'8 e' }").map((n) => n[1])).toEqual([1440, 480, 480]);
    expect(notes("{ \\tuplet 3/2 { c'8 d' e' } \\times 2/3 { c'4 d' e' } }").map((n) => n[0])).toEqual([0, 320, 640, 960, 1600, 2240]);
    expect(notes("{ R1*3/4 c'4 ~ c'2 }")).toEqual([[2880, 2880, 60]]);
    expect(pitches("\\relative c' { \\repeat unfold 2 { c4 d } \\repeat volta 2 { e } }")).toEqual([60, 62, 60, 62, 64]);
    expect(notes("{ <c' e'>4 q 8 }")).toEqual([
      [0, 960, 60],
      [0, 960, 64],
      [960, 960, 60],
      [960, 960, 64],
      [1920, 480, 60],
      [1920, 480, 64],
    ]);
  });

  it('grace notes, signs, texts, Scheme and comments make no sound', () => {
    const text = `% a comment { c1 }
      %{ and { a longer one %}
      #(set-global-staff-size 18)
      { \\once \\override NoteHead.color = #red \\grace { d'16 } c'4-.->^"up"\\f\\( e'-1_\\markup { \\bold "low" } g'\\)\\! r a'\\rest }`;
    expect(notes(text)).toEqual([
      [0, 960, 60],
      [960, 960, 64],
      [1920, 960, 67],
    ]);
  });

  it('a song as people write it: variables, a pickup, voices, chords, words under slurs', () => {
    const song = read(`\\version "2.24.0"
      \\header { title = "Little \\"Fixture\\"" composer = "Tonwerk" }
      global = { \\key d \\minor \\time 3/4 \\partial 4 s4 s2.*2 }
      harmonies = \\chordmode { s4 d2.:m a:7/cis }
      melody = \\relative a' { a4 | d2( e4) | cis2. }
      verse = \\lyricmode { Oh \\skip 1 yes __ in -- deed }
      bass = \\relative c { r4 | d2. | << { a'2. } \\\\ { a,2. } >> }
      \\score {
        <<
          \\new ChordNames \\harmonies
          \\new Staff \\with { instrumentName = "Voice" midiInstrument = #"flute" } <<
            \\new Voice = "tune" { \\global }
            \\new Voice = "tune" { \\tempo "Slow" 4. = 40 \\melody }
            \\new Lyrics \\lyricsto "tune" \\verse
          >>
          \\new Staff { \\set Staff.midiInstrument = "acoustic bass" \\clef bass << \\global \\bass >> }
        >>
        \\layout { \\context { \\Score \\omit BarNumber } }
      }
      \\score { \\unfoldRepeats \\melody \\midi { } }`);
    expect([song.title, song.artist]).toEqual(['Little "Fixture"', 'Tonwerk']);
    expect(song.keyMap).toEqual([{ tick: 0, tonic: 2, mode: 'minor' }]);
    expect(song.meterMap).toEqual([{ bar: 0, numerator: 3, denominator: 4 }]);
    expect(song.tempoMap).toEqual([{ tick: 0, bpm: 60 }]);
    // the pickup is the last beat of the first bar
    expect(song.chords).toEqual([
      { tick: 2880, chord: 'Dm' },
      { tick: 5760, chord: 'A7/C#' },
    ]);
    expect(song.tracks.map((t) => (t.kind === 'instrument' ? t.instrument : t.kind))).toEqual([{ gmProgram: 73 }, { gmProgram: 32 }]);
    expect(notesOf(song.tracks[0])).toEqual([
      [1920, 960, 69],
      [2880, 1920, 74],
      [4800, 960, 76],
      [5760, 2880, 73],
    ]);
    expect(notesOf(song.tracks[1])).toEqual([
      [2880, 2880, 50],
      [5760, 2880, 45],
      [5760, 2880, 57],
    ]);
    expect(words(song)).toEqual([
      [1920, 'Oh '],
      [5760, 'yes '],
    ]);
  });

  it('words right after the notes; drums', () => {
    expect(words(read("\\relative c' { c4 d e } \\addlyrics { Sun -- light falls }"))).toEqual([
      [0, 'Sun'],
      [960, 'light '],
      [1920, 'falls '],
    ]);
    const kit = read('\\new DrumStaff \\drummode { bd4 <sn hh>8 hihat }');
    expect(kit.tracks[0]).toMatchObject({ instrument: { instrumentId: 'gm-drums' } });
    expect(notesOf(kit.tracks[0]).map((n) => n[2])).toEqual([36, 38, 42, 42]);
  });

  it('knows its 128 instruments, and LilyPond from other text', () => {
    expect([INSTRUMENTS.length, INSTRUMENTS[24], INSTRUMENTS[73], INSTRUMENTS[127]]).toEqual([
      128,
      'acoustic guitar (nylon)',
      'flute',
      'gunshot',
    ]);
    expect(isLilyPond('\\version "2.24.0" { c\'4 }')).toBe(true);
    expect(isLilyPond('Am  C\nHello {there}')).toBe(false);
    expect(() => read('Hello there')).toThrow('without notes');
    expect(() => read('a = { \\a } \\score { \\a }')).toThrow();
  });
});
