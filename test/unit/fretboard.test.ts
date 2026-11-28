import { describe, expect, it } from 'vitest';
import { fretboardLayout } from '@/plugins/builtin/fretboard/fretboardLayout';
import { createPanels, fretRange, soundingNotes } from '@/plugins/builtin/tab-player/playerPanels';

const beat = (staff: unknown, notes: [string: number, fret: number, isDead?: boolean][]) => ({
  voice: { bar: { staff } },
  notes: notes.map(([string, fret, isDead = false]) => ({ string, fret, isDead })),
});

describe('fretboard', () => {
  it('takes the notes of the shown staff; alphaTab’s string 1 is the lowest, our 0 the top line', () => {
    const guitar = { tuning: [64, 59, 55, 50, 45, 40], bars: [] };
    const bass = { tuning: [43, 38, 33, 28], bars: [] };
    const notes = soundingNotes(
      [
        beat(guitar, [
          [1, 0],
          [5, 2],
          [3, 9, true],
        ]),
        beat(bass, [[1, 3]]),
      ],
      guitar,
    );
    expect(notes).toEqual([
      { string: 5, fret: 0 },
      { string: 1, fret: 2 },
    ]);
  });

  it('shows at least 12 frets, more when the song goes higher', () => {
    const staff = (frets: number[]) => ({
      tuning: [],
      bars: [
        {
          voices: [
            {
              beats: [
                beat(
                  null,
                  frets.map((f) => [1, f]),
                ),
              ],
            },
          ],
        },
      ],
    });
    expect(fretRange(staff([0, 5]))).toBe(12);
    expect(fretRange(staff([3, 17]))).toBe(17);
  });

  it('is mirrored for left-handed players: the nut and open strings go right', () => {
    const right = fretboardLayout(6, 12, false);
    const left = fretboardLayout(6, 12, true);
    expect(right.nut).toBeLessThan(right.fretX(12));
    expect(left.nut).toBeGreaterThan(left.fretX(12));
    expect(left.noteX(0)).toBe(right.width - right.noteX(0));
    expect(left.noteX(3)).toBe(right.width - right.noteX(3));
    expect(right.doubleDots.map((d) => d.y.length)).toEqual([2]);
  });

  it('panels come and go, in order', () => {
    const { panels, registerPanel } = createPanels();
    const b = registerPanel({ id: 'b', order: 20, component: {} });
    registerPanel({ id: 'a', order: 10, component: {} });
    expect(panels.map((p) => p.id)).toEqual(['a', 'b']);
    b.dispose();
    b.dispose();
    expect(panels.map((p) => p.id)).toEqual(['a']);
  });
});
