import { describe, expect, it } from 'vitest';
import guitar from '@/plugins/builtin/learn-guitar/curriculum.json';
import type { Curriculum } from '@/plugins/builtin/learn-path/curriculum';
import texts from '@/plugins/builtin/learn-path/i18n/en.json';
import { isMelody, skillPathsOf } from '@/plugins/builtin/learn-path/skillPaths';
import { makeWorkout } from '@/plugins/builtin/learn-path/workout';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import { theory } from '@/theory/startTheory';

const CURRICULA = [piano, guitar] as Curriculum[];
const DAYS = Array.from({ length: 28 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
const make = (curriculum: Curriculum, day: string, { weak = [] as string[], done = [] as string[] } = {}) =>
  makeWorkout({ curriculum, day, weak, isDone: (path, step) => done.includes(`${path}/${step}`) }, theory)!;
const parts = (unit: ReturnType<typeof make>) => unit.exercises.map((e) => (e.part as string).split('.').at(-1));
const allSteps = (c: Curriculum) => skillPathsOf(c).flatMap((p) => p.units.map((u) => `${p.id}/${u.id}`));

describe('the daily workout', () => {
  it('a beginner: warm-up, new exercises and a song – eight in all, every day of a month', () => {
    for (const curriculum of CURRICULA) {
      for (const day of DAYS) {
        const unit = make(curriculum, day);
        expect(parts(unit), `${curriculum.id} ${day}`).toEqual(['warmUp', 'warmUp', 'new', 'new', 'new', 'new', 'new', 'song']);
        expect(unit.exercises.at(-1)!.type).toBe('song');
      }
    }
    expect(Object.keys(texts['learn-path'].workout.parts).sort()).toEqual(['new', 'song', 'warmUp', 'weak']);
  });

  it('is the same all day, and another one the next day: each path has its turn', () => {
    expect(make(CURRICULA[0]!, '2026-12-09')).toEqual(make(CURRICULA[0]!, '2026-12-09'));
    const kinds = (day: string) => make(CURRICULA[0]!, day).exercises.filter((e) => e.part === 'learn-path.workout.parts.new')[0]!.type;
    expect(new Set(DAYS.slice(0, 4).map(kinds)).size).toBeGreaterThan(1);
  });

  it('brings weak notes back – those the instrument has exercises for – in place of new ones', () => {
    const unit = make(CURRICULA[0]!, '2026-12-09', { weak: ['rhythm:0,1', 'E4', 'chord:Em', 'G4', 'D4'] });
    expect(parts(unit)).toEqual(['warmUp', 'warmUp', 'new', 'new', 'new', 'weak', 'weak', 'song']);
    expect(unit.exercises.filter((e) => e.part === 'learn-path.workout.parts.weak').map((e) => e.note)).toEqual(['E4', 'G4']);
  });

  it('goes on when every level is passed', () => {
    for (const curriculum of CURRICULA) {
      for (const day of DAYS) {
        const list = parts(make(curriculum, day, { done: allSteps(curriculum) }));
        expect(list).toEqual(expect.arrayContaining(['warmUp', 'new', 'song']));
        expect(list.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('takes one exercise of a level whose exercises are whole melodies', () => {
    const path = skillPathsOf(CURRICULA[1]!).find((p) => p.id.endsWith('.technique'))!;
    const scales = path.units.find((u) => isMelody(path, u))!;
    const done = allSteps(CURRICULA[1]!).filter((key) => key !== `${path.id}/${scales.id}`);
    const list = parts(make(CURRICULA[1]!, '2026-12-09', { done }));
    expect(list.filter((p) => p === 'new')).toHaveLength(1);
  });

  it('is undefined without skill paths', () => {
    expect(
      makeWorkout({ curriculum: { ...CURRICULA[0]!, paths: [] }, day: '2026-12-09', weak: [], isDone: () => false }, theory),
    ).toBeUndefined();
  });
});
