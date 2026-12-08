import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { karaokeFormatPlugin } from '../../plugins/format-karaoke/src';
import { readLrc } from '../../plugins/format-karaoke/src/lrc';
import { readUltraStar } from '../../plugins/format-karaoke/src/ultraStar';
import { textTabFormatPlugin } from '../../plugins/format-texttab/src';
import { startFormats } from '@/formats/startFormats';
import type { Project, ServiceMap } from '@/plugin-api';
import { createProject, createTrack } from '@/project/schema';
import { isChord } from '@/theory/chordSymbols';

const build = { newProject: createProject, newTrack: createTrack };
const text = (name: string) => readFileSync(`test/fixtures/karaoke/${name}`, 'utf8');
const source = (fileName: string) => ({ importer: 'format-karaoke', fileName });
const voices = (project: Project) => project.tracks.flatMap((t) => (t.kind === 'instrument' ? [t] : []));
/** The lyrics as their lines, joined. */
const linesOf = (project: Project, track = 0) =>
  (voices(project)[track]!.lyrics ?? [])
    .reduce<string[]>((lines, l) => (l.line ? [...lines, l.text] : [...lines.slice(0, -1), `${lines.at(-1)}${l.text}`]), [])
    .map((l) => l.trim());

describe('karaoke files', () => {
  it('LRC: lines and words at their times, the offset, title and artist', () => {
    const song = readLrc(text('morning.lrc'), build, source('morning.lrc'));
    expect(song).toMatchObject({ title: 'Morning on the Hill', artist: 'Tonwerk', meta: { source: source('morning.lrc') } });
    expect(linesOf(song)).toEqual([
      'Morning light comes up the hill',
      'Birds are singing',
      'Sing along, sing along',
      'Sing along, sing along',
    ]);
    // 120 BPM: a second is 1920 ticks; the offset of +200 ms shows everything earlier
    const lyrics = voices(song)[0]!.lyrics!;
    expect(lyrics.map((l) => l.tick)).toEqual([3456, 12096, 13056, 13824, 14592, 22656, 38016]);
    expect(lyrics.slice(1, 5).map((l) => l.text)).toEqual(['Birds ', 'are ', 'sing', 'ing']);
    expect(voices(song)[0]!.clips).toEqual([]);
  });

  it('LRC: refuses a text without times', () => {
    expect(() => readLrc('Just words\nno times', build, source('x.lrc'))).toThrow(/no timed lyrics/);
  });

  it('UltraStar: the melody with a syllable on each note, tempo, start and line breaks', () => {
    const song = readUltraStar(text('morning.txt'), build, source('morning.txt'));
    expect(song).toMatchObject({ title: 'Morning on the Hill', artist: 'Tonwerk', tempoMap: [{ tick: 0, bpm: 240 }] });
    const [voice] = voices(song);
    // a beat is a sixteenth (240 ticks); the gap of 1 s at 240 BPM is 3840 ticks; pitch 0 is middle C
    expect(voice!.clips[0]!.notes.map((n) => [n.tick, n.durationTicks, n.pitch])).toEqual([
      [3840, 480, 60],
      [4320, 480, 62],
      [4800, 960, 64],
      [6720, 480, 67],
      [7200, 480, 65],
      [7680, 1440, 64],
      [9120, 480, 64], // "~": the syllable held on, a note without a word
    ]);
    expect(linesOf(song)).toEqual(['Morning light', 'Sing along hey']);
    // the freestyle "hey" is a word without a note
    expect(voice!.lyrics!.at(-1)).toEqual({ tick: 10080, text: ' hey' });
  });

  it('UltraStar: a duet is a track per singer, with their names; decimal commas in the tempo', () => {
    const song = readUltraStar(text('duet.txt'), build, source('duet.txt'));
    expect(song.tempoMap).toEqual([{ tick: 0, bpm: 120.5 }]);
    expect(voices(song).map((t) => [t.name, t.clips[0]!.notes.map((n) => n.pitch)])).toEqual([
      ['High', [67, 69]],
      ['Low', [55, 57]],
    ]);
    expect([linesOf(song, 0), linesOf(song, 1)]).toEqual([['Hello'], ['Hello']]);
  });

  it('UltraStar: relative beats count from each line break', () => {
    const song = readUltraStar('#TITLE:R\n#BPM:60\n#RELATIVE:YES\n: 0 4 0 a\n- 8 8\n: 0 4 0 b\nE', build, source('r.txt'));
    expect(voices(song)[0]!.clips[0]!.notes.map((n) => n.tick)).toEqual([0, 1920]);
  });

  it('UltraStar: refuses a song without tempo or notes', () => {
    expect(() => readUltraStar('#TITLE:X\n: 0 1 0 a', build, source('x.txt'))).toThrow(/#BPM/);
    expect(() => readUltraStar('#TITLE:X\n#BPM:100\nE', build, source('x.txt'))).toThrow(/no notes/);
  });

  it('a .txt opens as an UltraStar song only when it is one – else as a text tab', async () => {
    const services: Partial<ServiceMap> = { formats: startFormats(), theory: { isChord } as never };
    const ctx = {
      i18n: { registerMessages: () => {} },
      glossary: { registerTerm: () => {} },
      services: { get: (id: keyof ServiceMap) => services[id] },
    };
    [textTabFormatPlugin, karaokeFormatPlugin].forEach((plugin) => plugin.activate(ctx as never));
    const formats = services.formats!;
    const file = (name: string, body: string) => ({ name, type: '', data: new TextEncoder().encode(body).buffer as ArrayBuffer });

    expect((await formats.read(file('morning.txt', text('morning.txt')))).meta.source?.importer).toBe('format-karaoke');
    expect((await formats.read(file('song.txt', 'Am  C\nHello there'))).meta.source?.importer).toBe('format-texttab');
    expect((await formats.read(file('morning.lrc', text('morning.lrc')))).title).toBe('Morning on the Hill');
    // without the file's content (the paste button asks so) the text tab answers
    expect(formats.formatFor('pasted.txt')?.id).toBe('texttab');
  });
});
