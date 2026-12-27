import { describe, expect, it } from 'vitest';
import { lengthOf, readPieces, replace, slice, zeroCrossing, type Piece } from '@/plugins/builtin/sound-editor/pieces';

const piece = (sourceId: string, offset: number, length: number): Piece => ({ sourceId, offset, length });
/** Recordings whose samples are their own places: 0, 1, 2 … */
const read = async (_id: string, start: number, count: number) => [Float32Array.from({ length: count }, (_, i) => start + i)];

describe('pieces', () => {
  const pieces = [piece('a', 0, 10), piece('b', 100, 10)];

  it('takes a part out across two recordings and puts another there', () => {
    expect(slice(pieces, 8, 13)).toEqual([piece('a', 8, 2), piece('b', 100, 3)]);
    expect(replace(pieces, 8, 13)).toEqual([piece('a', 0, 8), piece('b', 103, 7)]);
    expect(replace(pieces, 5, 5, [{ offset: 0, length: 3 }])).toEqual([
      piece('a', 0, 5),
      { offset: 0, length: 3 },
      piece('a', 5, 5),
      piece('b', 100, 10),
    ]);
    expect(lengthOf(replace(pieces, 0, 20))).toBe(0);
  });

  it('reads the samples one after the other, silence between, mono on both sides', async () => {
    const [left, right] = await readPieces([piece('a', 5, 3), { offset: 0, length: 2 }, piece('b', 50, 3)], 2, 1, 6, read);
    expect([...left!]).toEqual([6, 7, 0, 0, 50, 51]);
    expect(right).toEqual(left);
  });

  it('finds the nearest place where the wave goes up through zero', () => {
    const wave = Float32Array.from({ length: 100 }, (_, i) => Math.sin(((i - 20.5) / 40) * 2 * Math.PI));
    expect(zeroCrossing([wave], 30)).toBe(21);
    expect(zeroCrossing([wave], 50)).toBe(61);
    expect(zeroCrossing([new Float32Array(100).fill(0.5)], 30)).toBe(30);
  });
});
