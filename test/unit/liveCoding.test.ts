import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '@/plugins/builtin/live-coding/examples';
import de from '@/plugins/builtin/live-coding/i18n/de.json';
import en from '@/plugins/builtin/live-coding/i18n/en.json';
import { notesOfBar, PARTS, readProgram } from '@/plugins/builtin/live-coding/program';

/** A bar of the first line: "place in 48ths:pitch". */
function bar(text: string, n = 0): string {
  const { lines, problems } = readProgram(text);
  expect(problems).toEqual([]);
  return notesOfBar(lines[0]!, n)
    .map((note) => `${note.tick / 80}:${note.pitch}`)
    .join(' ');
}
const lengths = (text: string, n = 0) => notesOfBar(readProgram(text).lines[0]!, n).map((note) => note.durationTicks / 960);
const problem = (text: string) => readProgram(text).problems.map((p) => `${p.line} ${p.text.split('.').at(-1)}`);

describe('patterns', () => {
  it('share a bar evenly', () => {
    expect(bar('drums: kick hihat snare hihat')).toBe('0:36 12:42 24:38 36:42');
    expect(bar('drums: kick [hihat hihat] r snare')).toBe('0:36 12:42 18:42 36:38');
    expect(bar("piano: c f# bb, c'")).toBe('0:60 12:66 24:58 36:72');
    expect(lengths('piano: c _ _ d')).toEqual([3, 1]);
    expect(bar('piano: _ d')).toBe('24:62');
  });
  it('have a note in the middle of each instrument, and chords', () => {
    expect(bar('bass: c "Am/E"')).toBe('0:36 24:40');
    expect(bar('piano: (c e) "Am7"')).toBe('0:60 0:64 24:57 24:60 24:64 24:67');
    expect(bar('piano: "C/G"')).toBe('0:43 0:48 0:52 0:55');
  });
  it('go through their bars and take turns', () => {
    const text = 'piano: c d | e <f g> |';
    expect([0, 1, 2, 3, 4].map((n) => bar(text, n))).toEqual(['0:60 24:62', '0:64 24:65', '0:60 24:62', '0:64 24:67', '0:60 24:62']);
    expect(bar('piano: <c d>*4')).toBe('0:60 12:62 24:60 36:62');
    expect(bar('piano: c | | d', 1)).toBe('');
  });
  it('repeat and spread', () => {
    expect(bar('drums: hihat*3 kick')).toBe('0:42 8:42 16:42 24:36');
    expect(bar('drums: kick(3,8)')).toBe('0:36 18:36 36:36');
    expect(bar('drums: [kick snare]*2')).toBe('0:36 12:38 24:36 36:38');
  });
  it('are changed as a whole', () => {
    expect(bar('piano: c d | e f .fast 2')).toBe('0:60 12:62 24:64 36:65');
    expect([0, 1, 2].map((n) => bar('piano: c d e .slow 2', n))).toEqual(['0:60 32:62', '16:64', '0:60 32:62']);
    expect(lengths('piano: c .slow 2')).toEqual([8]);
    expect(bar('piano: c [d e] .reverse')).toBe('0:64 12:62 24:60');
    expect([0, 1, 2].map((n) => bar('piano: c d .up 12 .every 2 reverse', n))).toEqual(['0:72 24:74', '0:74 24:72', '0:72 24:74']);
    expect(notesOfBar(readProgram('drums: kick .volume 100').lines[0]!, 0)[0]!.velocity).toBe(127);
  });
  it('play a step that is slow once, where thirds do not end on a tick', () => {
    const { lines } = readProgram('piano: c d e f g a b .slow 3');
    expect([0, 1, 2].flatMap((n) => notesOfBar(lines[0]!, n))).toHaveLength(7);
  });
});

describe('a program', () => {
  it('has a tempo, notes to oneself and mistakes by their line', () => {
    const { bpm, lines, problems } = readProgram('// mine\ntempo: 90\n\ndrums: kick // boom\npiano: c x d');
    expect({ bpm, lines: lines.length }).toEqual({ bpm: 90, lines: 1 });
    expect(problems).toEqual([{ line: 5, error: true, text: 'live-coding.problems.unknown', params: { word: 'x' } }]);
  });
  it.each([
    ['kick snare', 'line'],
    ['tuba: c', 'part'],
    ['constructor: c', 'part'],
    ['tempo: fast', 'tempo'],
    ['piano: h', 'h'],
    ['piano: kick', 'notNote'],
    ['drums: c', 'notDrum'],
    ['drums: "Am"', 'notDrum'],
    ['piano: "Hm"', 'chord'],
    ["piano: c''''''", 'range'],
    ['piano: [c d', 'bracket'],
    ['piano: c]', 'bracket'],
    ['piano: [c | d]', 'bracket'],
    ['piano: *2', 'nothing'],
    ['piano: c*99', 'number'],
    ['piano: c*', 'number'],
    ['piano: c(5,3)', 'number'],
    ['piano: c .loud', 'change'],
    ['piano: c .reverse 2', 'change'],
    ['piano: c .every 4', 'change'],
    ['piano: c .fast', 'changeNumber'],
    ['drums: kick .up 2', 'notForDrums'],
    ['drums: [[[kick*16]*16]*16]*16', 'tooMany'],
    ['drums: kick*16 .fast 16 .fast 16', 'tooMany'],
    [`piano: ${'['.repeat(5000)}`, 'tooMany'],
  ])('tells what is wrong with %.40s', (text, what) => {
    expect(problem(text)).toEqual([`1 ${what}`]);
    expect(Object.keys(en['live-coding'].problems)).toContain(what);
  });
  it('is there for every example, and every part has a name', () => {
    for (const [id, text] of Object.entries(EXAMPLES)) {
      const { lines, problems } = readProgram(text);
      expect(problems, id).toEqual([]);
      expect(
        lines.every((line) => Array.from({ length: 8 }, (_, n) => notesOfBar(line, n)).flat().length),
        id,
      ).toBe(true);
      expect(en['live-coding'].examples).toHaveProperty(id);
    }
    for (const texts of [en, de]) {
      expect(Object.keys(texts['live-coding'].parts)).toEqual(Object.keys(PARTS));
    }
    expect(Object.keys(de['live-coding'].problems)).toEqual(Object.keys(en['live-coding'].problems));
  });
});
