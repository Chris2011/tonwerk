import { describe, expect, it } from 'vitest';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { tabBeatTicks } from '@/project/tabBeat';
import { createProject, createTrack } from '@/project/schema';

const build = { newProject: createProject, newTrack: createTrack };
const tex = (text: string) => ({ name: 'song.atex', data: new TextEncoder().encode(text).buffer as ArrayBuffer });
const convert = async (text: string, change?: (score: Awaited<ReturnType<typeof readScore>>) => void) => {
  const score = await readScore(tex(text));
  change?.(score);
  return scoreToProject(score, build, { importer: 'test', fileName: 'song.atex' });
};

describe('alphaTab score → Tonwerk project', () => {
  it('turns a guitar into a tab track: our string order, frets, rests, chords of notes', async () => {
    const project = await convert(String.raw`\title "Probe" \artist "Me" \tempo 90
\track "Guitar" \tuning E4 B3 G3 D3 A2 E2
0.6.4 2.5.4 (0.3 2.2).4 r.4 | 3.1.2 3.1.2`);
    expect(project).toMatchObject({ title: 'Probe', artist: 'Me', meta: { source: { importer: 'test', fileName: 'song.atex' } } });
    const [guitar] = project.tracks;
    expect(guitar).toMatchObject({ kind: 'tab', name: 'Guitar', instrument: 'guitar', tuning: [40, 45, 50, 55, 59, 64], capo: 0 });
    const beats = guitar!.kind === 'tab' ? guitar.measures[0]!.beats : [];
    expect(beats.map((b) => b.notes)).toEqual([
      [{ string: 0, fret: 0 }], // low E
      [{ string: 1, fret: 2 }], // A string, fret 2
      [
        { string: 3, fret: 0 },
        { string: 4, fret: 2 },
      ],
      [],
    ]);
    expect(beats.map((b) => [b.duration, b.rest])).toEqual([
      [4, false],
      [4, false],
      [4, false],
      [4, true],
    ]);
  });

  it('keeps techniques: tie, hammer-on, slide, vibrato, palm mute, let ring, dead note, harmonic, bend', async () => {
    const project = await convert(String.raw`\track "Guitar"
3.1{v}.4 3.1{pm}.4 3.1{lr}.4 x.1.4 | 5.1{h}.4 7.1.4 3.1{sl}.4 5.1.4 | 12.1{nh}.4 5.1{b (0 4)}.4 5.1.2`);
    const beats = project.tracks[0]!.kind === 'tab' ? project.tracks[0]!.measures.flatMap((m) => m.beats) : [];
    const types = beats.map((b) => b.notes[0]?.techniques?.map((t) => t.type) ?? []);
    expect(types[0]).toContain('vibrato');
    expect(types[1]).toContain('palmMute');
    expect(types[2]).toContain('letRing');
    expect(types[3]).toContain('dead');
    expect(types[4]).toContain('hammer');
    expect(types[6]).toContain('slide');
    expect(types[8]).toContain('harmonic');
    expect(beats[9]!.notes[0]!.techniques).toContainEqual({ type: 'bend', semitones: 2 });
  });

  it('keeps how notes are played: accents as velocity, staccato, slurs, pizzicato until arco', async () => {
    const project = await convert(
      String.raw`\track "Violin" \staff{score} \instrument violin
:8 C4{ac} C4{st} D4{slur s1} E4 F4{slur s1} G4 A4{txt "pizz."} B4 | C5{txt "arco"}.1`,
    );
    const [violin] = project.tracks;
    const notes = violin!.kind === 'instrument' ? violin.clips[0]!.notes : [];
    expect(notes[0]!.velocity).toBeGreaterThan(notes[1]!.velocity);
    expect(notes.map((n) => n.articulation)).toEqual([
      undefined,
      'staccato',
      'legato',
      'legato',
      undefined,
      undefined,
      'pizzicato',
      'pizzicato',
      undefined,
    ]);
  });

  it('keeps the triplets of a tab', async () => {
    const project = await convert(String.raw`\track "Guitar" \tuning E4 B3 G3 D3 A2 E2
1.1.8{tu 3} 2.1.8{tu 3} 3.1.8{tu 3} 4.1.4 r.2`);
    const [guitar] = project.tracks;
    const [first, , , after] = guitar!.kind === 'tab' ? guitar.measures[0]!.beats : [];
    expect(tabBeatTicks(first!, project.ppq)).toBe(320);
    expect(after).not.toHaveProperty('tuplet');
  });

  it('a song of a collection (MusicXML) has its own title and composer, not the collection and arranger', async () => {
    const xml = (titles: string) => `<?xml version="1.0"?><score-partwise version="4.0">${titles}
      <part-list><score-part id="P1"><part-name>Voice</part-name></score-part></part-list>
      <part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>${'<note><rest/><duration>4</duration></note>'}</measure></part>
      </score-partwise>`;
    const score = (head: string) => readScore({ name: 'a.musicxml', data: new TextEncoder().encode(xml(head)).buffer as ArrayBuffer });
    const title = async (titles: string) => (await score(titles)).title;
    expect(await title('<work><work-title>Op.3</work-title></work><movement-title>Heidenröslein</movement-title>')).toBe('Heidenröslein');
    expect(await title('<work><work-title>Erlkönig</work-title></work>')).toBe('Erlkönig');
    expect(await title('<movement-title>Mondnacht</movement-title>')).toBe('Mondnacht');
    // the music is by the composer, not by who arranged or typed it
    const names = '<creator type="composer">Max Reger</creator><creator type="arranger">Typed by somebody</creator>';
    expect((await score(`<identification>${names}</identification>`)).music).toBe('Max\u00a0Reger');
  });

  it('MusicXML of Sibelius: real chords only, no row in its chord font, no footnotes, C743 as C7sus4', async () => {
    const words = (text: string, font: string) =>
      `<direction><direction-type><words font-family="${font}">${text}</words></direction-type></direction>`;
    const degree = (value: number, type: string) =>
      `<degree><degree-value>${value}</degree-value><degree-alter>0</degree-alter><degree-type>${type}</degree-type></degree>`;
    const note = '<note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>half</type></note>';
    const beats = async (chord: string) => {
      const xml = `<?xml version="1.0"?><score-partwise version="3.0"><part-list><score-part id="P1"><part-name>V</part-name></score-part></part-list>
        <part id="P1"><measure number="1"><attributes><divisions>1</divisions></attributes>
        ${words('Verse', 'Plantin')}${words('D¨7€5', 'Opus Chords Std')}${chord}${note}${words('A footnote. '.repeat(9), 'Minion')}${note}</measure></part></score-partwise>`;
      const score = await readScore({ name: 'a.musicxml', data: new TextEncoder().encode(xml).buffer as ArrayBuffer });
      return score.tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats.map((b) => [b.chord?.name, b.text]);
    };
    const chord = `<harmony><root><root-step>C</root-step></root><kind>dominant</kind>${degree(4, 'add')}${degree(3, 'subtract')}</harmony>`;
    expect(await beats(chord)).toEqual([
      ['C7sus4', 'Verse'],
      [undefined, null],
    ]);
    // without real chords, those words are better than nothing
    expect((await beats('')).flat()).toContain('D¨7€5');
  });

  it('turns a drum staff into an instrument track with the General MIDI drum kit', async () => {
    const project = await convert(
      String.raw`\track "Kit"
0.6.4`,
      (score) => (score.tracks[0]!.staves[0]!.isPercussion = true),
    );
    expect(project.tracks[0]).toMatchObject({ kind: 'instrument', instrument: { instrumentId: 'gm-drums' } });
  });

  it('turns a piano (MusicXML) into an instrument track with notes in ticks, and keeps tempo, meter and key changes', async () => {
    const note = (step: string, octave: number, type: string, duration: number, dot = '') =>
      `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><type>${type}</type>${dot}</note>`;
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name>
    <score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument>
    <midi-instrument id="P1-I1"><midi-program>5</midi-program></midi-instrument></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><key><fifths>2</fifths><mode>major</mode></key>
        <time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      <direction><sound tempo="100"/></direction>
      ${note('C', 4, 'quarter', 1)}${note('E', 4, 'quarter', 1)}${note('G', 4, 'half', 2)}
    </measure>
    <measure number="2">
      <attributes><key><fifths>0</fifths><mode>minor</mode></key><time><beats>3</beats><beat-type>4</beat-type></time></attributes>
      <direction><sound tempo="120"/></direction>
      ${note('C', 5, 'half', 3, '<dot/>')}
    </measure>
  </part>
</score-partwise>`;
    const project = scoreToProject(
      await readScore({ name: 'song.musicxml', data: new TextEncoder().encode(xml).buffer as ArrayBuffer }),
      build,
      { importer: 'test' },
    );
    expect(project.tempoMap).toEqual([
      { tick: 0, bpm: 100 },
      { tick: 3840, bpm: 120 },
    ]);
    expect(project.meterMap).toEqual([
      { bar: 0, numerator: 4, denominator: 4 },
      { bar: 1, numerator: 3, denominator: 4 },
    ]);
    expect(project.keyMap).toEqual([
      { tick: 0, tonic: 2, mode: 'major' }, // D major
      { tick: 3840, tonic: 9, mode: 'minor' }, // A minor
    ]);
    const [piano] = project.tracks;
    expect(piano).toMatchObject({ kind: 'instrument', name: 'Piano', instrument: { gmProgram: 4 } });
    const notes = piano!.kind === 'instrument' ? piano.clips[0]!.notes : [];
    expect(notes.map((n) => [n.tick, n.durationTicks, n.pitch])).toEqual([
      [0, 960, 60],
      [960, 960, 64],
      [1920, 1920, 67],
      [3840, 2880, 72],
    ]);
  });
});
