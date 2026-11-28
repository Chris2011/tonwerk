import { describe, expect, it } from 'vitest';
import { lastDays } from '@/plugins/builtin/progress/week';

describe('the last days', () => {
  it('lists seven local days up to today, oldest first, in whole minutes – across a month end', () => {
    const days = lastDays({ '2026-11-30': 125, '2026-12-02': 59 }, new Date(2026, 11, 2, 22, 0));
    expect(days.map((d) => d.day)).toEqual([
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
    expect(days.map((d) => d.minutes)).toEqual([0, 0, 0, 0, 2, 0, 0]);
  });
});
