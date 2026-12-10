import { describe, expect, it } from 'vitest';
import type { Curriculum } from '@/plugins/builtin/learn-path/curriculum';
import { generateUnit } from '@/plugins/builtin/learn-path/generateUnit';
import { instrumentOf, overviewOf, recordScore } from '@/plugins/builtin/learn-path/overview';
import { NO_PROGRESS, practise } from '@/plugins/builtin/learn-path/progress';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import { theory } from '@/theory/startTheory';

const TODAY = '2026-12-10';
const RHYTHM = 'learn-piano.curriculum/rhythm';
const SCALES = 'learn-piano.curriculum/scales';
const times = (count: number, skill: string, share: number, day: string, from = NO_PROGRESS) =>
  Array.from({ length: count }).reduce<typeof NO_PROGRESS>((p) => recordScore(p, skill, share, day), from);

describe('the overview of an instrument', () => {
  it('a path, a curriculum and a skill belong to the plugin that brings them', () => {
    expect(['learn-piano.treble', 'learn-piano.curriculum.right', RHYTHM].map(instrumentOf)).toEqual(Array(3).fill('learn-piano'));
  });

  it('shows the share right, week by week – eight weeks, the last one is this', () => {
    let p = times(1, RHYTHM, 1, TODAY);
    p = recordScore(p, SCALES, 0.5, '2026-12-07'); // the Monday of the same week
    p = recordScore(p, RHYTHM, 0, '2026-12-06'); // the Sunday before
    p = recordScore(p, 'learn-guitar.curriculum/rhythm', 0, TODAY); // another instrument
    const { weeks } = overviewOf(p, 'learn-piano', TODAY);
    expect(weeks).toHaveLength(8);
    expect(weeks.slice(-3)).toEqual([
      { monday: '2026-11-23', share: null },
      { monday: '2026-11-30', share: 0 },
      { monday: '2026-12-07', share: 0.75 },
    ]);
  });

  it('names the strongest and the weakest skill once there is enough to tell', () => {
    const few = times(4, SCALES, 0.2, TODAY, times(9, RHYTHM, 1, TODAY));
    expect(overviewOf(few, 'learn-piano', TODAY).strongest).toBeUndefined(); // one skill with enough: none to compare
    const { strongest, weakest } = overviewOf(recordScore(few, SCALES, 0.2, TODAY), 'learn-piano', TODAY);
    expect(strongest).toEqual({ skill: RHYTHM, share: 1 });
    expect(weakest!.skill).toBe(SCALES);
    expect(weakest!.share).toBeCloseTo(0.2);
  });

  it('forgets days older than the weeks shown', () => {
    const p = recordScore(recordScore(NO_PROGRESS, RHYTHM, 0, '2026-01-01'), RHYTHM, 1, TODAY);
    expect(Object.keys(p.skills[RHYTHM]!)).toEqual([TODAY]);
  });

  it('counts the time on an instrument too, if it is known', () => {
    const p = practise(practise(NO_PROGRESS, TODAY, 10, 'learn-piano'), TODAY, 10);
    expect([p.seconds[TODAY], p.instruments]).toEqual([20, { 'learn-piano': 10 }]);
  });

  it('a generated exercise names its skill', () => {
    const unit = generateUnit({ curriculum: piano as Curriculum, skill: 'rhythm', level: 0, seed: 1 }, theory)!;
    expect(unit.exercises.every((e) => e.skill === RHYTHM)).toBe(true);
  });
});
