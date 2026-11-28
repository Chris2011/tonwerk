import { describe, expect, it } from 'vitest';
import { headstockLayout } from '@/plugins/builtin/tuner/headstockLayout';

describe('headstockLayout', () => {
  it('3+3 guitar: outer strings take the pegs nearest the nut, so no string crosses', () => {
    const { pegs, rows } = headstockLayout(6);
    expect(rows).toBe(3);
    // E A D on the left (low E at the bottom), G B E on the right (high E at the bottom).
    expect(pegs.map((p) => [p.side, p.row])).toEqual([
      ['left', 2],
      ['left', 1],
      ['left', 0],
      ['right', 0],
      ['right', 1],
      ['right', 2],
    ]);
  });

  it('odd counts put the extra peg on the left; 12 strings give 6 rows', () => {
    expect(headstockLayout(5).pegs.filter((p) => p.side === 'left')).toHaveLength(3);
    expect(headstockLayout(12).rows).toBe(6);
    expect(headstockLayout(3).pegs.map((p) => p.side)).toEqual(['left', 'left', 'right']);
  });

  it('inline (bass): every peg on one side, the lowest string farthest from the nut', () => {
    const { pegs, rows } = headstockLayout(5, 'inline');
    expect(rows).toBe(5);
    expect(pegs.every((p) => p.side === 'left')).toBe(true);
    expect(pegs.map((p) => p.row)).toEqual([0, 1, 2, 3, 4]);
  });
});
