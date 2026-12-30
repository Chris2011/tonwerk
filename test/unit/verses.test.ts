import * as alphaTab from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { inRows, projectToScore, withHyphens } from '@/plugins/builtin/alphatab/projectToScore';
import { readScore } from '@/plugins/builtin/alphatab/readScore';
import { scoreToProject } from '@/plugins/builtin/alphatab/scoreToProject';
import { writeProject } from '@/plugins/builtin/alphatab/writeProject';
import { readMidi } from '@/plugins/builtin/format-midi/readMidi';
import { readMuseScore } from '@/plugins/builtin/format-musescore/readMuseScore';
import { writeMscx, writeMscz } from '@/plugins/builtin/format-musescore/writeMuseScore';
import { createProject, createTrack } from '@/project/schema';
import type { InstrumentTrack, Lyric, Project } from '@/project/types';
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

const Q = 960;
const build = { newProject: createProject, newTrack: createTrack };
const source = { importer: 'test' };
const word = (beat: number, text: string, verse?: number): Lyric => ({ tick: beat * Q, text, ...(verse && { verse }) });
/** Six bars of quarters: two verses, a third that comes later, and a line of music with words of the second only. */
const WORDS = [
  word(0, 'Son'),
  word(0, 'Mond ', 2),
  word(1, 'ne '),
  word(1, 'geht ', 2),
  word(2, 'scheint '),
  word(2, 'un', 3),
  word(3, 'ter ', 3),
  word(16, 'auf ', 2),
  word(21, 'da ', 2),
];
function song(words = WORDS): Project {
  const project = createProject('Verses');
  const notes = Array.from({ length: 24 }, (_, i) => ({ tick: i * Q, durationTicks: Q, pitch: 60 + (i % 5), velocity: 80 }));
  const track = createTrack('instrument', 'Voice') as InstrumentTrack;
  project.tracks = [
    { ...track, instrument: { gmProgram: 52 }, clips: [{ id: 'v', startTick: 0, lengthTicks: 24 * Q, notes }], lyrics: words },
  ];
  return project;
}
const lyrics = (project: Project) => (project.tracks[0] as InstrumentTrack).lyrics;
const score = (project = song()) => projectToScore(alphaTab, project);

describe('verses', () => {
  it.each(['musicxml', 'gp7', 'gpx', 'alphatex'] as const)('%s', async (as) => {
    const data = (await writeProject(song(), as)).buffer;
    const name = { musicxml: 'v.musicxml', gp7: 'v.gp', gpx: 'v.gpx', alphatex: 'v.alphatex' }[as];
    expect(lyrics(scoreToProject(await readScore({ name, data }), build, source))).toEqual(WORDS);
  });
  it('MuseScore', async () => {
    const mscz = await writeMscz(writeMscx(alphaTab, score()));
    expect(lyrics(await readMuseScore(await mscz.arrayBuffer(), build, source))).toEqual(WORDS);
  });
  it('ABC', () => {
    expect(lyrics(readAbc(writeAbc(score()), build, source))).toEqual(WORDS);
    // words that begin on the second line of music
    const late = [word(16, 'spät ')];
    expect(lyrics(readAbc(writeAbc(score(song(late))), build, source))).toEqual(late);
  });
  it('LilyPond', () => {
    expect(lyrics(readLilyPond(writeLilyPond(score()), build, source))).toEqual(WORDS);
    const short = tidyLilyPond(writeLilyPond(score()));
    expect(lyrics(readLilyPond(short, build, source))).toEqual(WORDS);
    expect(checkLilyPond(short)).toEqual([]);
    // of two voices on a staff the first sings
    const two = readLilyPond(
      '\\score { << \\new Staff << \\new Voice = "a" { c\'4 d\' } \\new Voice = "b" { a4 b } >> \\new Lyrics \\lyricsto "a" { one two } \\new Lyrics \\lyricsto "b" { no no } >> }',
      build,
      source,
    );
    expect(lyrics(two)).toEqual([word(0, 'one '), word(1, 'two ')]);
  });
  it('MEI', () => expect(lyrics(readMei(writeMei(score()), build, source))).toEqual(WORDS));

  it('are rows of one height on the sheet', () => {
    const beats = inRows(withHyphens(score())).tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats;
    expect(beats.map((b) => b.lyrics)).toEqual([
      ['Son-\u200b', 'Mond\u200b'],
      ['ne\u200b', 'geht\u200b'],
      ['scheint\u200b', '\u200b', 'un-\u200b'],
      ['\u200b', '\u200b', 'ter\u200b'],
    ]);
    const one = inRows(withHyphens(score(song([word(0, 'la ')])))).tracks[0]!.staves[0]!.bars[0]!.voices[0]!.beats;
    expect(one[0]!.lyrics).toEqual(['la']);
  });

  it('MIDI has the first', async () => {
    const midi = readMidi((await writeProject(song(), 'midi')).buffer, build, source);
    const sung = midi.tracks.find((t): t is InstrumentTrack => t.kind === 'instrument' && !!t.lyrics)!;
    expect(sung.lyrics!.map((l) => l.text.trim())).toEqual(['Son', 'ne', 'scheint']);
  });
});
