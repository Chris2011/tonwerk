import { describe, expect, it } from 'vitest';
import { diagramOf } from '@/plugins/builtin/chord-library/diagram';

describe('chord diagram', () => {
  it('draws open shapes at the nut, with x and o', () => {
    expect(diagramOf({ frets: [null, 3, 2, 0, 1, 0], baseFret: 1 })).toEqual({ strings: ['x', 3, 2, 'o', 1, 'o'], baseFret: 1 });
  });

  it('finds the barre and counts rows from the start fret', () => {
    expect(diagramOf({ frets: [null, 2, 4, 4, 3, 2], baseFret: 1 })).toEqual({
      strings: ['x', 2, 4, 4, 3, 2],
      barre: { row: 2, from: 1, to: 5 },
      baseFret: 1,
    });
    expect(diagramOf({ frets: [7, 9, 9, 7, 7, 7], baseFret: 7 })).toMatchObject({
      strings: [1, 3, 3, 1, 1, 1],
      barre: { row: 1, from: 0, to: 5 },
    });
    // no barre over an open string
    expect(diagramOf({ frets: [1, 0, 3, 2, 1, 1], baseFret: 1 }).barre).toBeUndefined();
  });

  it('mirrors for left-handed players', () => {
    expect(diagramOf({ frets: [null, 3, 2, 0, 1, 0], baseFret: 1 }, true).strings).toEqual(['o', 1, 'o', 2, 3, 'x']);
  });
});
