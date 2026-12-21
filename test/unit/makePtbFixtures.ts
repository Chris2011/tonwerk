import { writeFileSync } from 'node:fs';
import { writePtb } from './ptbWriter.ts';

/** Writes the Power Tab test files: `node --experimental-strip-types test/unit/makePtbFixtures.ts` (they are kept in the repository). */
const STANDARD = [64, 59, 55, 50, 45, 40];
const n = (string: number, fret: number, flags = 0, complex?: number[]) => ({ string, fret, flags, complex });

writeFileSync(
  'test/fixtures/powertab/riff.ptb',
  writePtb({
    title: 'Fixture Riff',
    artist: 'Tonwerk',
    program: 25,
    tuning: STANDARD,
    capo: 0,
    tempo: 96,
    systems: [
      [
        {
          chord: 4,
          positions: [
            { duration: 8, notes: [n(5, 0)] },
            { duration: 8, notes: [n(5, 3)] },
            { duration: 4, notes: [n(5, 5)] },
            { duration: 8, notes: [n(4, 0)] },
            { duration: 8, notes: [n(4, 3)] },
            { duration: 4, notes: [n(4, 5)] },
          ],
        },
        {
          positions: [
            { duration: 2, notes: [n(3, 2), n(4, 2), n(5, 0)] },
            { duration: 4, flags: 0x4, notes: [] },
            { duration: 4, notes: [n(5, 0, 0x2)] },
          ],
        },
      ],
    ],
  }),
);

writeFileSync(
  'test/fixtures/powertab/fx.ptb',
  writePtb({
    title: 'Fixture Effects',
    artist: 'Tonwerk',
    program: 29,
    tuning: STANDARD,
    capo: 2,
    tempo: 120,
    systems: [
      [
        {
          chord: 9,
          key: 1,
          positions: [
            { duration: 8, notes: [n(2, 5, 0x8)] },
            { duration: 8, notes: [n(2, 7)] },
            { duration: 8, notes: [n(1, 5, 0, [0x64000102])] },
            { duration: 8, notes: [n(1, 7)] },
            { duration: 4, notes: [n(0, 8, 0, [0x65000020])] },
            { duration: 4, flags: 0x8, notes: [n(0, 5)] },
          ],
        },
      ],
      [
        {
          positions: [
            { duration: 8, flags: 0x2000, notes: [n(5, 0)] },
            { duration: 8, flags: 0x2000, notes: [n(5, 0)] },
            { duration: 4, notes: [n(4, 12, 0x40)] },
            { duration: 4, flags: 0x80000, notes: [n(3, 2), n(2, 2)] },
            { duration: 4, notes: [n(3, 2, 0x1), n(2, 2, 0x1)] },
          ],
        },
        {
          positions: [
            { duration: 8, tuplet: [3, 2], notes: [n(1, 5)] },
            { duration: 8, tuplet: [3, 2], notes: [n(1, 7)] },
            { duration: 8, tuplet: [3, 2], notes: [n(1, 8)] },
            { duration: 4, flags: 0x1, notes: [n(0, 7)] },
            { duration: 8, notes: [n(0, 5)] },
            { duration: 4, notes: [n(0, 7)] },
          ],
        },
      ],
    ],
  }),
);
