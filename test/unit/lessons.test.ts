import { describe, expect, it } from 'vitest';
import guitar from '@/plugins/builtin/learn-guitar/path.json';
import guitarEn from '@/plugins/builtin/learn-guitar/i18n/en.json';
import piano from '@/plugins/builtin/learn-piano/path.json';
import pianoEn from '@/plugins/builtin/learn-piano/i18n/en.json';
import { parseNote } from '@/theory/notes';

const BUILT_IN = ['choice', 'meet-notes', 'recognise-note', 'play-note', 'listen', 'rhythm', 'song'];
const lookup = (messages: object, key: string) =>
  key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
const notesOf = (exercise: Record<string, unknown>) =>
  [exercise.note, ...((exercise.notes as string[]) ?? []), ...((exercise.play as string[][]) ?? []).flat()].filter((n) => n !== undefined);
const keysOf = (exercise: Record<string, unknown>) =>
  [
    exercise.title,
    exercise.hint,
    exercise.question,
    ...((exercise.options as string[]) ?? []),
    ...((exercise.captions as string[]) ?? []),
  ].filter((k): k is string => typeof k === 'string');

describe.each([
  ['piano', piano, pianoEn],
  ['guitar', guitar, guitarEn],
])('%s lessons (data)', (_name, path, messages) => {
  const exercises = path.units.flatMap((u) => u.exercises as Record<string, unknown>[]);

  it('use built-in exercise types and real notes only', () => {
    for (const exercise of exercises) {
      expect(BUILT_IN).toContain(exercise.type);
      for (const note of notesOf(exercise)) {
        expect(parseNote(note as string), String(note)).toBeDefined();
      }
    }
  });

  it('have 5–10 tasks per unit (pages that only show notes do not count) and an English text for every key', () => {
    for (const unit of path.units) {
      const tasks = unit.exercises.filter((e) => e.type !== 'meet-notes');
      expect(tasks.length).toBeGreaterThanOrEqual(5);
      expect(tasks.length).toBeLessThanOrEqual(10);
    }
    for (const key of [path.title, path.subtitle, ...path.units.map((u) => u.title), ...exercises.flatMap(keysOf)]) {
      expect(lookup(messages, key), key).toEqual(expect.any(String));
    }
  });
});

it('the first piano unit stays within C4–G4, ending in a song', () => {
  const unit = piano.units[0]!;
  const midis = unit.exercises.flatMap((e) => notesOf(e as Record<string, unknown>)).map((n) => parseNote(n as string)!);
  expect(Math.min(...midis)).toBe(60);
  expect(Math.max(...midis)).toBe(67);
  expect(unit.exercises.at(-1)!.type).toBe('song');
});
