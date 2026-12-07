import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readChordPro, writeChordPro } from '../../plugins/format-chordpro/src/chordPro';
import { createProject, createTrack } from '@/project/schema';
import { parseChord } from '@/theory/chordSymbols';

const build = { newProject: createProject, newTrack: createTrack };
const theory = { parseChord };
const from = { importer: 'format-chordpro', fileName: 'lantern.cho' };
const fixture = readFileSync('test/fixtures/chordpro/lantern.cho', 'utf8');
const read = (text: string) => readChordPro(text, build, theory, from);
const chordsOf = (project: ReturnType<typeof read>) => {
  const track = project.tracks[0]!;
  if (track.kind !== 'chords') {
    throw new Error('no chord track');
  }
  return track;
};

describe('ChordPro', () => {
  it('reads title, artist, key, capo and tempo', () => {
    const song = read(fixture);
    expect(song).toMatchObject({
      title: 'Lantern on the Hill',
      artist: 'The Fixture Band',
      keyMap: [{ tick: 0, tonic: 9, mode: 'minor' }],
    });
    expect(song.tempoMap).toEqual([{ tick: 0, bpm: 96 }]);
    expect(song.meta.source).toEqual(from);
    expect(chordsOf(song)).toMatchObject({ kind: 'chords', capo: 2 });
  });

  it('reads lyrics with their chords at the right places, sections, comments and tabs', () => {
    const lines = chordsOf(read(fixture)).lines;
    expect(lines[0]).toEqual({ type: 'heading', text: 'Verse 1', chords: [] });
    expect(lines[1]).toEqual({
      type: 'lyrics',
      text: 'Light the lantern on the hill,',
      chords: [
        { at: 0, chord: 'Am' },
        { at: 18, chord: 'F' },
      ],
    });
    expect(lines.filter((l) => l.type === 'heading').map((l) => l.text)).toEqual(['Verse 1', 'Chorus', 'Intro riff', 'Chorus']);
    expect(lines.find((l) => l.type === 'comment')?.text).toBe('Twice, quieter the second time');
    expect(lines.filter((l) => l.type === 'tab').map((l) => l.text)).toEqual([
      'e|-----0---------|',
      'B|---1---1-------|',
      'G|-2-------2-----|',
    ]);
    // the "#" line is no lyrics; no empty lines at the ends
    expect(lines.some((l) => l.text.includes('Written for'))).toBe(false);
    expect(lines.at(-1)).toEqual({ type: 'heading', text: 'Chorus', chords: [] });
  });

  it('keeps chords that stand alone and chords past the end of the words', () => {
    const lines = chordsOf(read('[C] [G] [Am]\nGo [D]')).lines;
    expect(lines[0]).toEqual({
      type: 'lyrics',
      text: '',
      chords: [
        { at: 0, chord: 'C' },
        { at: 1, chord: 'G' },
        { at: 2, chord: 'Am' },
      ],
    });
    expect(lines[1]!.chords).toEqual([{ at: 3, chord: 'D' }]);
  });

  it('takes the file name as title and refuses text without ChordPro', () => {
    expect(read('[G]Hello').title).toBe('lantern');
    expect(() => read('Just some words.\nNothing more.')).toThrow(/no ChordPro/);
  });

  it('writes what it reads back the same', () => {
    const song = read(fixture);
    const again = read(writeChordPro(song));
    expect(again).toMatchObject({ title: song.title, artist: song.artist, keyMap: song.keyMap, tempoMap: song.tempoMap });
    expect(chordsOf(again).capo).toBe(2);
    expect(chordsOf(again).lines).toEqual(chordsOf(song).lines);
    expect(writeChordPro(song)).toContain('[Am]Light the lantern [F]on the hill,');
  });
});
