import { describe, expect, it } from 'vitest';
import guitar from '@/plugins/builtin/learn-guitar/curriculum.json';
import { challengeSong, FIRST_GOAL, scoreToBeat, weekOf } from '@/plugins/builtin/learn-path/challenge';
import type { Curriculum } from '@/plugins/builtin/learn-path/curriculum';
import piano from '@/plugins/builtin/learn-piano/curriculum.json';
import { theory } from '@/theory/startTheory';

describe('the weekly challenge', () => {
  it('a week starts on Monday – over months and years', () => {
    expect(weekOf('2026-12-07')).toBe('2026-12-07');
    expect(weekOf('2026-12-13')).toBe('2026-12-07');
    expect(weekOf('2026-12-14')).toBe('2026-12-14');
    expect(weekOf('2027-01-02')).toBe('2026-12-28');
  });

  it('the score to beat is the best of the last week played, on this instrument', () => {
    const played = { '2026-11-23/piano': 4000, '2026-11-30/piano': 2500, '2026-12-07/piano': 9000, '2026-11-30/guitar': 800 };
    expect(scoreToBeat(played, '2026-12-07', 'piano')).toBe(2500); // not this week's own
    expect(scoreToBeat(played, '2026-12-07', 'guitar')).toBe(800);
    expect(scoreToBeat(played, '2026-12-28', 'piano')).toBe(9000); // weeks without a run in between
    expect(scoreToBeat({}, '2026-12-07', 'piano')).toBe(FIRST_GOAL);
    expect(scoreToBeat({ '2026-11-30/piano': 0 }, '2026-12-07', 'piano')).toBe(FIRST_GOAL);
  });

  it('a song for each instrument: the same all week, another one the next, always as long, in its range', () => {
    const weeks = Array.from({ length: 52 }, (_, i) => weekOf(new Date(Date.UTC(2027, 0, 4 + 7 * i)).toISOString().slice(0, 10)));
    expect(new Set(weeks).size).toBe(52);
    for (const curriculum of [piano, guitar] as Curriculum[]) {
      const [low, high] = [theory.parseNote(curriculum.challenge!.from)!, theory.parseNote(curriculum.challenge!.to)!];
      const songs = weeks.map((week) => challengeSong(curriculum, week, theory));
      for (const song of songs) {
        expect(song).toHaveLength(32);
        const midi = song.map((n) => theory.parseNote(n)!);
        expect(Math.min(...midi)).toBeGreaterThanOrEqual(low);
        expect(Math.max(...midi)).toBeLessThanOrEqual(high);
      }
      expect(challengeSong(curriculum, weeks[0]!, theory)).toEqual(songs[0]);
      expect(new Set(songs.map((s) => s.join())).size).toBe(52);
    }
  });
});
