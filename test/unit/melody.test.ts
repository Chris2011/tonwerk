import { describe, expect, it } from 'vitest';
import { melody, type MelodyRequest } from '@/plugins/builtin/learn-path/melody';
import { seeded } from '@/plugins/builtin/learn-path/random';

/** The rules of a generated melody, over many seeds, keys, ranges and lengths. */
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const degree = (midi: number, tonic: number) => MAJOR.indexOf((midi - tonic + 120) % 12);

const REQUESTS: MelodyRequest[] = [];
for (let tonic = 0; tonic < 12; tonic++) {
  for (const [from, to] of [
    [60, 72],
    [57, 76],
    [40, 64],
  ] as const) {
    for (const length of [3, 8, 12, 16]) {
      REQUESTS.push({ tonic, from, to, length });
    }
  }
}
const SEEDS = Array.from({ length: 25 }, (_, i) => i * 104729 + 3);

describe('melody', () => {
  it('the same seed gives the same melody', () => {
    const request = { tonic: 7, from: 55, to: 79, length: 16 };
    expect(melody(request, seeded(5))).toEqual(melody(request, seeded(5)));
    expect(melody(request, seeded(5))).not.toEqual(melody(request, seeded(6)));
  });

  it('keeps its rules over many seeds, keys, ranges and lengths', () => {
    let steps = 0;
    let moves = 0;
    for (const request of REQUESTS) {
      for (const seed of SEEDS) {
        const notes = melody(request, seeded(seed));
        const scale = Array.from({ length: request.to - request.from + 1 }, (_, i) => request.from + i).filter(
          (m) => degree(m, request.tonic) >= 0,
        );
        const at = notes.map((n) => scale.indexOf(n));
        const context = JSON.stringify({ request, seed, notes });

        expect(notes, context).toHaveLength(request.length);
        expect(
          at.every((i) => i >= 0),
          `in key and range: ${context}`,
        ).toBe(true);
        expect([0, 2, 4], `starts on 1, 3 or 5: ${context}`).toContain(degree(notes[0]!, request.tonic));
        expect(degree(notes.at(-1)!, request.tonic), `ends on the tonic: ${context}`).toBe(0);
        expect(Math.abs(at.at(-1)! - at.at(-2)!), `the tonic by step: ${context}`).toBe(1);

        for (let i = 1; i < at.length; i++) {
          const move = at[i]! - at[i - 1]!;
          moves++;
          steps += Math.abs(move) <= 1 ? 1 : 0;
          // a leap bigger than a third is answered by a step the other way
          if (Math.abs(move) > 2 && i + 1 < at.length) {
            const next = at[i + 1]! - at[i]!;
            expect(Math.abs(next), `step after a leap: ${context}`).toBe(1);
            expect(Math.sign(next), `back the other way: ${context}`).toBe(-Math.sign(move));
          }
        }
      }
    }
    // mostly steps
    expect(steps / moves).toBeGreaterThan(0.6);
  });
});
