import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readTextTab, writeTextTab } from '../../plugins/format-texttab/src/textTab';
import { createProject, createTrack } from '@/project/schema';
import { isChord } from '@/theory/chordSymbols';

const build = { newProject: createProject, newTrack: createTrack };
const from = { importer: 'format-texttab', fileName: 'lantern.txt' };
const fixture = readFileSync('test/fixtures/texttab/lantern.txt', 'utf8');
const read = (text: string) => readTextTab(text, build, { isChord }, from);
const chordsOf = (project: ReturnType<typeof read>) => {
  const track = project.tracks[0]!;
  if (track.kind !== 'chords') {
    throw new Error('no chord track');
  }
  return track;
};

describe('text tabs', () => {
  it('reads title, artist and capo from the head', () => {
    const song = read(fixture);
    expect(song).toMatchObject({
      title: 'Lantern on the Hill',
      artist: 'The Fixture Band',
    });
    expect(song.meta.source).toEqual(from);
    expect(chordsOf(song).capo).toBe(2);
  });

  it('puts the chords of a chord line over the lyrics below, at their columns', () => {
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
    expect(lines.filter((l) => l.type === 'heading').map((l) => l.text)).toEqual(['Verse 1', 'Chorus', 'Intro riff']);
    expect(lines.filter((l) => l.type === 'tab')).toHaveLength(3);
    // chords with bars and repeats, standing alone
    expect(lines.at(-1)).toMatchObject({
      text: '',
      chords: [{ chord: 'Am' }, { chord: 'F' }, { chord: 'C' }, { chord: 'G' }],
    });
  });

  it('keeps lyrics without chords and takes the file name when there is no title line', () => {
    const lines = chordsOf(read('G\nHello\nAm I the one?\n')).lines;
    expect(lines).toEqual([
      { type: 'lyrics', text: 'Hello', chords: [{ at: 0, chord: 'G' }] },
      { type: 'lyrics', text: 'Am I the one?', chords: [] },
    ]);
    expect(read('G\nHello').title).toBe('lantern');
  });

  it('refuses text without chords or tabs', () => {
    expect(() => read('Just some words.\n\nNothing more.')).toThrow(/no chords or tabs/);
  });

  it('writes what it reads back the same', () => {
    const song = read(fixture);
    const text = writeTextTab(song);
    const again = read(text);
    expect(again).toMatchObject({ title: song.title, artist: song.artist });
    expect(chordsOf(again).capo).toBe(2);
    expect(chordsOf(again).lines).toEqual(chordsOf(song).lines);
    expect(text).toContain('Am                F\nLight the lantern on the hill,');
  });
});
