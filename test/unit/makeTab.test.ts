import { describe, expect, it } from 'vitest';
import { makeTab } from '@/plugins/builtin/notation-editor/makeTab';

const QUARTER = 960;
const BAR = 4 * QUARTER;
const guitar = { instrument: 'guitar', tuning: [40, 45, 50, 55, 59, 64], capo: 0 };
const note = (tick: number, durationTicks: number, pitch: number) => ({ tick, durationTicks, pitch, velocity: 0.8 });
const read = (tab: ReturnType<typeof makeTab>['tab']) =>
  tab.measures.map((m) =>
    m.beats.map((b) => {
      const notes = b.notes.map((n) => `${n.string}/${n.fret}${n.techniques?.some((t) => t.type === 'tie') ? '~' : ''}`);
      return `${b.duration}${'.'.repeat(b.dots)} ${b.rest ? 'rest' : notes.join(' ')}`;
    }),
  );

describe('a tab made from notes', () => {
  it('keeps triplets', () => {
    const { tab } = makeTab([note(0, 320, 40), note(320, 320, 45), note(640, 320, 50)], guitar, [BAR]);
    expect(tab.measures[0]!.beats.map((b) => b.tuplet)).toEqual([[3, 2], [3, 2], [3, 2], undefined]);
  });

  it('puts each note low on the neck, snaps lengths and writes rests', () => {
    const { tab, left } = makeTab([note(10, QUARTER - 30, 40), note(QUARTER, 2 * QUARTER, 60)], guitar, [BAR]);
    expect(read(tab)).toEqual([['4 0/0', '2 4/1', '4 rest']]);
    expect(left).toBe(0);
  });

  it('ties a note over the bar line on its own string, also under a new note', () => {
    const { tab } = makeTab([note(3 * QUARTER, 2 * QUARTER, 64), note(BAR, QUARTER, 65)], guitar, [BAR, BAR]);
    expect(read(tab)[0]).toEqual(['2. rest', '4 5/0']);
    // the open E still sounds, so the F goes to the string below
    expect(read(tab)[1]![0]).toBe('4 4/6 5/0~');
  });

  it('counts what no string has, and frets from the capo', () => {
    const { tab, left } = makeTab([note(0, BAR, 30), note(0, BAR, 47)], { ...guitar, capo: 2 }, [BAR]);
    expect(read(tab)).toEqual([['1 1/0']]);
    expect(left).toBe(1);
  });
});
