import { describe, expect, it } from 'vitest';
import type { Curriculum } from '@/plugins/builtin/learn-path/curriculum';
import { generateUnit } from '@/plugins/builtin/learn-path/generateUnit';
import { finishTraining, nextLevel, NO_PROGRESS } from '@/plugins/builtin/learn-path/progress';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import { theory } from '@/theory/startTheory';

/** The training adapts: the level follows the score, and weak items come back in about a third of a unit. */
const curriculum = piano as Curriculum;

describe('adapting the training', () => {
  it('a level goes up from 90 % right, back below 60 %, and stays within the skill', () => {
    expect(nextLevel(0, 0.9, 5)).toBe(1);
    expect(nextLevel(2, 0.75, 5)).toBe(2);
    expect(nextLevel(2, 0.5, 5)).toBe(1);
    expect(nextLevel(0, 0.1, 5)).toBe(0);
    expect(nextLevel(4, 1, 5)).toBe(4);
  });

  it('a training unit counts points and the streak, moves the level, and is never marked done', () => {
    let p = finishTraining(NO_PROGRESS, 'piano/read-treble', 1, 5, 8, '2026-11-29');
    expect(p.training['piano/read-treble']).toEqual({ level: 1, units: 1 });
    expect(p).toMatchObject({ xp: 80, streak: { days: 1, last: '2026-11-29' }, done: [] });
    p = finishTraining(p, 'piano/read-treble', 0.4, 5, 8, '2026-11-30');
    expect(p.training['piano/read-treble']).toEqual({ level: 0, units: 2 });
    expect(p.streak.days).toBe(2);
  });

  it('every third exercise drills a weak item the level can give; items it cannot give are skipped', () => {
    const drilled = generateUnit({ curriculum, skill: 'read-treble', level: 0, seed: 3, focus: ['E4'] }, theory)!;
    expect([1, 4, 7].map((i) => drilled.exercises[i]!.note)).toEqual(['E4', 'E4', 'E4']);
    // the focus list goes round: C6 (out of range) and interval-7 (no note) give a random note of the level instead
    const mixed = generateUnit({ curriculum, skill: 'read-treble', level: 0, seed: 3, focus: ['C6', 'E4', 'interval-7'] }, theory)!;
    expect(mixed.exercises[4]!.note).toBe('E4');
    mixed.exercises.forEach((e) => expect(theory.parseNote(e.note as string)!).toBeLessThanOrEqual(theory.parseNote('G4')!));
  });

  it('intervals and chords take their focus too', () => {
    const intervals = generateUnit({ curriculum, skill: 'hear-intervals', level: 0, seed: 9, focus: ['interval-7'] }, theory)!;
    expect([1, 4, 7].map((i) => intervals.exercises[i]!.answer)).toEqual(Array(3).fill('learn-path.intervals.7'));
    const chords = generateUnit({ curriculum, skill: 'hear-chords', level: 0, seed: 9, focus: ['chord-minor'] }, theory)!;
    expect([1, 4, 7].map((i) => chords.exercises[i]!.answer)).toEqual(Array(3).fill('learn-path.chords.minor'));
  });
});
