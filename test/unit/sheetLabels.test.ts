import { describe, expect, it } from 'vitest';
import { lineLetters, sheetLabels, staveKinds, type BarBoundsLike, type LookupLike } from '@/plugins/builtin/tab-player/sheetLabels';

const guitar = { isStringed: true, tuning: [64, 59, 55, 50, 45, 40], showTablature: true, showStandardNotation: true };
const flute = { isStringed: false, tuning: [], showTablature: false, showStandardNotation: true };
const rect = (y: number, h: number) => ({ x: 50, y, w: 200, h });
const note = (realValue: number, isDead = false) => ({ noteHeadBounds: { x: 100, y: 200, w: 6, h: 8 }, note: { realValue, isDead } });

describe('sheet labels', () => {
  it('names the lines of each clef, top to bottom', () => {
    expect(lineLetters(4)).toEqual(['F', 'D', 'B', 'G', 'E']); // treble
    expect(lineLetters(3)).toEqual(['A', 'F', 'D', 'B', 'G']); // bass
    expect(lineLetters(1)).toEqual(['G', 'E', 'C', 'A', 'F']); // alto
    expect(lineLetters(0)).toEqual([]); // drums
  });

  it('knows which staves alphaTab draws for a staff', () => {
    expect(staveKinds('ScoreTab', guitar)).toEqual(['score', 'tab']);
    expect(staveKinds('Tab', guitar)).toEqual(['tab']);
    expect(staveKinds('Default', { ...guitar, showStandardNotation: false })).toEqual(['tab']);
    expect(staveKinds('ScoreTab', flute)).toEqual(['score']);
  });

  it('names lines on the first bar of a system, and tab notes only when asked', () => {
    const score: BarBoundsLike = { realBounds: rect(0, 36), bar: { clef: 4, staff: guitar }, beats: [] };
    const tab: BarBoundsLike = {
      realBounds: rect(100, 65),
      bar: { clef: 4, staff: guitar },
      beats: [{ notes: [note(67), note(40, true)] }],
    };
    const second: BarBoundsLike = { ...tab, beats: [{ notes: [note(61)] }] };
    const lookup: LookupLike = { staffSystems: [{ bars: [{ bars: [score, tab] }, { bars: [{ ...score }, second] }] }] };

    const lines = sheetLabels(lookup, 'ScoreTab', { lines: true, notes: false });
    expect(lines.map((l) => l.letter).join('')).toBe('FDBGEEBGDAE');
    expect(lines[5]).toMatchObject({ x: 50, y: 100, gap: 13 });

    const notes = sheetLabels(lookup, 'ScoreTab', { lines: false, notes: true });
    expect(notes.map((l) => `${l.letter}${l.sharp ? '#' : ''}`)).toEqual(['G', 'C#']);
    expect(notes[0]).toMatchObject({ kind: 'note', x: 106, y: 200 });
  });
});
