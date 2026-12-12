import { describe, expect, it, vi } from 'vitest';
import { computed } from 'vue';
import { createLearnPathService, learnPathOptions, registry } from '@/plugins/builtin/learn-path/learnPathService';
import {
  dayOf,
  finishUnit,
  NO_PROGRESS,
  practise,
  recordAnswer,
  streakToday,
  unitKey,
  weakest,
  XP_PER_EXERCISE,
} from '@/plugins/builtin/learn-path/progress';

describe('learning progress', () => {
  it('gives points per exercise, marks the unit once and keeps the streak day by day', () => {
    let p = finishUnit(NO_PROGRESS, unitKey('piano', 'c-to-g'), 5, '2026-11-26');
    expect(p.xp).toBe(5 * XP_PER_EXERCISE);
    expect(p.streak).toEqual({ days: 1, last: '2026-11-26' });
    p = finishUnit(p, unitKey('piano', 'c-to-g'), 5, '2026-11-26'); // again the same day
    expect(p.done).toEqual(['piano/c-to-g']);
    expect(p.streak.days).toBe(1);
    p = finishUnit(p, 'piano/next', 3, '2026-11-27'); // the next day
    expect(p.streak.days).toBe(2);
    expect(streakToday(p, '2026-11-28')).toBe(2); // still alive until the end of tomorrow
    expect(streakToday(p, '2026-11-29')).toBe(0);
    expect(finishUnit(p, 'piano/next', 1, '2026-11-30').streak.days).toBe(1); // broken: starts again
  });

  it('crosses months and years for the streak', () => {
    const p = finishUnit(NO_PROGRESS, 'a/b', 1, '2026-12-31');
    expect(finishUnit(p, 'a/b', 1, '2027-01-01').streak.days).toBe(2);
    expect(dayOf(new Date(2027, 0, 5))).toBe('2027-01-05');
  });

  it('brings the weakest items back first', () => {
    let p = NO_PROGRESS;
    for (const [item, correct] of [
      ['C4', true],
      ['C4', true],
      ['C4', false],
      ['E4', false],
      ['G4', true],
    ] as const) {
      p = recordAnswer(p, item, correct);
    }
    expect(weakest(p, 5)).toEqual(['E4', 'C4']);
    expect(weakest(p, 1)).toEqual(['E4']);
  });
});

const fakeLearner = (done: string[] = []) => ({
  xp: computed(() => 30),
  streak: computed(() => 2),
  seconds: computed(() => ({ '2026-11-26': 120 })),
  workoutDone: computed(() => true),
  secondsOn: () => 90,
  overview: () => ({ weeks: [] }),
  isDone: (path: string, unit: string) => done.includes(`${path}/${unit}`),
  practise: vi.fn(),
  finishPractice: vi.fn(),
});

describe('learnPath service', () => {
  it("withdraws a plugin's paths and exercise types when that plugin is switched off", () => {
    const tracked: { dispose(): void }[] = [];
    const learnPathService = createLearnPathService(fakeLearner());
    const forPlugin = learnPathOptions(learnPathService).forPlugin!(
      { id: 'learn-piano', name: 'x', version: '1.0.0', apiVersion: 1 },
      (d) => {
        tracked.push(d);
        return d;
      },
    );
    forPlugin.registerPath({ id: 'learn-piano.treble', title: 't', icon: '🎹', units: [] });
    forPlugin.registerExerciseType({ id: 'test-type', component: {} });
    learnPathService.registerPath({ id: 'other', title: 'o', icon: '🎸', units: [] }).dispose();
    expect(registry.paths.map((p) => p.id)).toEqual(['learn-piano.treble']);
    tracked.forEach((d) => d.dispose());
    expect(registry.paths).toHaveLength(0);
    expect(registry.types).toHaveLength(0);
  });
});

describe('practice from other plugins', () => {
  it('counts its time (for an instrument too) and gives points for its exercises', () => {
    const learner = fakeLearner();
    const service = createLearnPathService(learner as never);
    service.practised(42.4, 7, 'learn-voice');
    expect(learner.practise).toHaveBeenCalledWith(42, 'learn-voice');
    expect(learner.finishPractice).toHaveBeenCalledWith(7);
    service.practised(0, 0);
    expect(learner.practise).toHaveBeenCalledTimes(1);
    expect(learner.finishPractice).toHaveBeenCalledTimes(1);
  });
});

describe('learn stats', () => {
  it('sums practice per day and tells each path how many units are done', () => {
    expect(practise(practise(NO_PROGRESS, '2026-11-26', 10), '2026-11-26', 10).seconds).toEqual({ '2026-11-26': 20 });
    const service = createLearnPathService(fakeLearner(['p/one']));
    const path = service.registerPath({
      id: 'p',
      title: 't',
      icon: '🎹',
      units: [
        { id: 'one', title: '1', exercises: [] },
        { id: 'two', title: '2', exercises: [] },
      ],
    });
    const path1 = { id: 'p', title: 't', subtitle: undefined, icon: '🎹', units: 2, done: 1 };
    expect(service.stats()).toEqual({
      xp: 30,
      streak: 2,
      seconds: { '2026-11-26': 120 },
      workout: { available: false, done: true },
      challenge: { available: false },
      paths: [path1],
      instruments: [{ id: 'p', title: 't', icon: '🎹', seconds: 90, paths: [path1], weeks: [], strongest: undefined, weakest: undefined }],
    });
    path.dispose();
  });
});
