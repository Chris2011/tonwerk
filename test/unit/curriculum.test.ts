import { describe, expect, it } from 'vitest';
import { STAGES, type Curriculum, type Skill } from '@/plugins/builtin/learn-path/curriculum';
import guitar from '@/plugins/builtin/learn-guitar/curriculum.json';
import guitarTexts from '@/plugins/builtin/learn-guitar/i18n/en.json';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import pianoTexts from '@/plugins/builtin/learn-piano/i18n/en.json';
import { parseNote } from '@/theory/notes';

/**
 * The curricula are data that generators will trust: every level has to make sense – notes that exist, ranges that
 * go up, frets the strings can reach, chord qualities and note values the generators know, texts that exist.
 */
const CURRICULA: [string, Curriculum, Record<string, unknown>][] = [
  ['piano', piano as Curriculum, pianoTexts],
  ['guitar', guitar as Curriculum, guitarTexts],
];
const QUALITIES = ['major', 'minor', 'diminished', 'augmented', 'major7', 'minor7', 'dominant7', 'half-diminished7'];
const VALUES = ['whole', 'half', 'dotted-half', 'quarter', 'dotted-quarter', 'eighth', 'dotted-eighth', 'sixteenth'];
const KEY = /^[A-G](b|#)?$/;
const SCALE = /^[A-G](b|#)? (major|minor|major pentatonic|minor pentatonic)$/;
const NUMERAL = /^b?(I|II|III|IV|V|VI|VII|i|ii|iii|iv|v|vi|vii)°?$/;

const text = (texts: Record<string, unknown>, key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], texts);
const note = (name: string) => {
  const midi = parseNote(name);
  expect(midi, name).toBeTypeOf('number');
  return midi!;
};

/** What each kind of level must hold. */
function checkLevel(skill: Skill, level: Skill['levels'][number]) {
  const l = level as unknown as Record<string, unknown>;
  switch (skill.kind) {
    case 'read-notes':
    case 'play-notes': {
      const [from, to] = [note(l.from as string), note(l.to as string)];
      expect(from).toBeLessThanOrEqual(to);
      (l.keys as string[] | undefined)?.forEach((key) => expect(key).toMatch(KEY));
      if (l.strings) {
        const strings = l.strings as number[];
        const [low, high] = l.frets as [number, number];
        expect(low).toBeLessThanOrEqual(high);
        expect(strings).toEqual([...strings].sort((a, b) => a - b));
        // the range is playable on those strings and frets
        expect(from).toBeGreaterThanOrEqual(strings[0]! + low);
        expect(to).toBeLessThanOrEqual(strings.at(-1)! + high);
      }
      break;
    }
    case 'hear-direction':
      expect(l.smallest as number).toBeGreaterThan(0);
      expect(l.smallest as number).toBeLessThanOrEqual(l.biggest as number);
      break;
    case 'hear-intervals':
      expect((l.intervals as number[]).every((i) => i >= 1 && i <= 12)).toBe(true);
      break;
    case 'hear-chords':
      expect(QUALITIES).toEqual(expect.arrayContaining(l.qualities as string[]));
      break;
    case 'hear-progressions':
      (l.progressions as string[][]).flat().forEach((numeral) => expect(numeral).toMatch(NUMERAL));
      break;
    case 'rhythm':
      expect(VALUES).toEqual(expect.arrayContaining(l.values as string[]));
      expect(l.bars as number).toBeGreaterThan(0);
      break;
    case 'scales':
      (l.scales as string[]).forEach((scale) => expect(scale).toMatch(SCALE));
      break;
    case 'sight-reading':
      expect(note(l.from as string)).toBeLessThan(note(l.to as string));
      (l.keys as string[]).forEach((key) => expect(key).toMatch(KEY));
      break;
  }
}

describe.each(CURRICULA)('curriculum: %s', (_name, curriculum, texts) => {
  it('has a title and skills with unique ids and existing texts', () => {
    expect(text(texts, curriculum.title)).toBeTypeOf('string');
    const ids = curriculum.skills.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    curriculum.skills.forEach((skill) => expect(text(texts, skill.title), skill.title).toBeTypeOf('string'));
  });

  it('every skill climbs: its levels go from beginner to advanced, never back', () => {
    for (const skill of curriculum.skills) {
      const stages = skill.levels.map((l) => STAGES.indexOf(l.stage));
      expect(stages.every((s) => s >= 0)).toBe(true);
      expect(stages).toEqual([...stages].sort((a, b) => a - b));
    }
  });

  it('there is something to learn at every stage', () => {
    const stages = new Set(curriculum.skills.flatMap((s) => s.levels.map((l) => l.stage)));
    expect([...stages].sort()).toEqual([...STAGES].sort());
  });

  it('every level holds what its generator needs', () => {
    curriculum.skills.forEach((skill) => skill.levels.forEach((level) => checkLevel(skill, level)));
  });
});
