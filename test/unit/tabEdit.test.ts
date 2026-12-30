import { describe, expect, it } from 'vitest';
import { cursorAt, placeOf, type Drawn } from '@/plugins/builtin/notation-editor/place';
import * as edit from '@/plugins/builtin/notation-editor/tabEdit';
import type { ClipTab } from '@/plugin-api';

const quarter = { duration: 4, dots: 0 } as const;
const ticks = () => 3840;
const at = (bar: number, beat: number, string = 0) => ({ bar, beat, string });
const empty = (bars = 1): ClipTab => ({
  instrument: 'guitar',
  tuning: [40, 45, 50, 55, 59, 64],
  capo: 0,
  measures: Array.from({ length: bars }, () => ({ beats: [] })),
});
/** A tab written note by note, as someone does it. */
function write(frets: number[], length: edit.Length = quarter) {
  let state = { tab: empty(), cursor: at(0, 0) };
  for (const fret of frets) {
    state = edit.forward(edit.putFret(state.tab, state.cursor, fret, length, ticks)!, state.cursor, ticks);
  }
  return state;
}
const frets = (tab: ClipTab) => tab.measures.map(({ beats }) => beats.map((b) => b.notes.map((n) => n.fret).join('+')));

describe('writing a tab', () => {
  it('note after note: a full bar goes on in a new one', () => {
    const { tab, cursor } = write([0, 1, 2, 3, 4]);
    expect(frets(tab)).toEqual([['0', '1', '2', '3'], ['4']]);
    expect(cursor).toEqual(at(1, 1));
    // nothing written there: no more empty bars
    expect(edit.forward(tab, cursor, ticks)).toEqual({ tab, cursor });
    expect(edit.back(tab, at(1, 0))).toEqual(at(0, 3));
    expect(edit.back(tab, at(0, 0))).toEqual(at(0, 0));
  });

  it('a chord on one beat, sorted by string; the same string again replaces', () => {
    let tab = edit.putFret(empty(), at(0, 0, 3), 7, quarter, ticks)!;
    tab = edit.putFret(tab, at(0, 0, 1), 5, quarter, ticks)!;
    tab = edit.putFret(tab, at(0, 0, 3), 9, quarter, ticks)!;
    expect(tab.measures[0]!.beats).toEqual([
      {
        ...quarter,
        rest: false,
        notes: [
          { string: 1, fret: 5 },
          { string: 3, fret: 9 },
        ],
      },
    ]);
  });

  it('the last beat takes the room that is left, a full bar none', () => {
    const dotted = { duration: 2, dots: 1 } as const;
    const { tab } = write([0, 1], dotted);
    expect(tab.measures[0]!.beats.map((b) => [b.duration, b.dots])).toEqual([
      [2, 1],
      [4, 0],
    ]);
    expect(edit.putFret(tab, at(0, 2), 0, quarter, ticks)).toBeUndefined();
    expect(edit.setLength(tab, at(0, 1), { duration: 2, dots: 0 }, ticks)).toBeUndefined();
    expect(edit.setLength(tab, at(0, 1), { duration: 8, dots: 0 }, ticks)?.measures[0]!.beats[1]).toMatchObject({
      duration: 8,
      notes: [{ fret: 1 }],
    });
  });

  it('triplets fill their bar', () => {
    const { tab } = write(
      Array.from({ length: 13 }, (_, i) => i),
      { duration: 8, dots: 0, tuplet: [3, 2] },
    );
    expect(tab.measures.map((m) => m.beats.length)).toEqual([12, 1]);
    expect(edit.setLength(tab, at(0, 0), { duration: 16, dots: 0 }, ticks)?.measures[0]!.beats[0]).not.toHaveProperty('tuplet');
  });

  it('delete takes the note, then the beat', () => {
    const { tab } = write([1, 2]);
    const silent = edit.remove(tab, at(0, 0))!;
    expect(silent.measures[0]!.beats[0]).toEqual({ ...quarter, rest: true, notes: [] });
    expect(frets(edit.remove(silent, at(0, 0))!)).toEqual([['2']]);
    expect(edit.remove(tab, at(0, 2))).toBeUndefined();
  });

  it('holds the notes of the beat before, over the bar line too, and lets go again', () => {
    const { tab, cursor } = write([1, 2, 3, 4]);
    const held = edit.hold(tab, cursor, quarter, ticks)!;
    expect(held.measures[1]!.beats[0]!.notes).toEqual([{ string: 0, fret: 4, techniques: [{ type: 'tie' }] }]);
    expect(edit.hold(held, cursor, quarter, ticks)!.measures[1]!.beats[0]).toMatchObject({ rest: true, notes: [] });
    expect(edit.hold(empty(), at(0, 0), quarter, ticks)).toBeUndefined();
  });

  it('techniques on and off, rests, beats and bars put in and taken out', () => {
    const { tab } = write([1, 2]);
    const bent = edit.toggle(tab, at(0, 0), { type: 'bend', semitones: 2 })!;
    expect(edit.noteAt(bent, at(0, 0))?.techniques).toEqual([{ type: 'bend', semitones: 2 }]);
    expect(edit.toggle(bent, at(0, 0), { type: 'bend', semitones: 2 })).toEqual(tab);
    expect(edit.toggle(tab, at(0, 0, 4), { type: 'dead' })).toBeUndefined();
    expect(edit.putRest(tab, at(0, 1), quarter, ticks)!.measures[0]!.beats[1]).toMatchObject({ rest: true, notes: [] });
    expect(frets(edit.insertBeat(tab, at(0, 1), quarter, ticks)!)).toEqual([['1', '', '2']]);
    expect(frets(edit.insertBars(tab, 1, [{ beats: [] }]))).toEqual([['1', '2'], []]);
    expect(frets(edit.removeBars(tab, 0))).toEqual([[]]);
    expect(frets(edit.insertBars(edit.insertBars(tab, 1, tab.measures), 0, [{ beats: [] }], 1))).toEqual([[], ['1', '2']]);
    expect(edit.within(tab, at(4, 7, 9))).toEqual(at(0, 0, 5));
    expect(frets(tab)).toEqual([['1', '2']]);
  });
});

describe('two voices', () => {
  const bass = { ...quarter, duration: 2, rest: false, notes: [{ string: 0, fret: 3 }] };

  it('the second is edited as the first is, and the first stays', () => {
    const { tab } = write([1, 2, 3]);
    const below = edit.putFret(edit.swapped(tab), at(0, 0), 3, { duration: 2, dots: 0 }, ticks)!;
    expect(edit.swapped(below).measures).toEqual([{ beats: tab.measures[0]!.beats, second: [bass] }]);
    // nothing left of it: a tab of one voice again
    expect(edit.swapped(edit.remove(edit.remove(below, at(0, 0))!, at(0, 0))!)).toEqual(tab);
  });

  it('going over to the other one keeps the time', () => {
    const { tab } = write([1, 2, 3]);
    const both = { ...tab, measures: [{ ...tab.measures[0]!, second: [bass, bass] }] };
    expect(edit.across(both, at(0, 2, 4))).toEqual(at(0, 1, 4));
    expect(edit.across(both, at(0, 1))).toEqual(at(0, 0));
    expect(edit.across(edit.swapped(both), at(0, 1))).toEqual(at(0, 2));
    expect(edit.across(tab, at(0, 2))).toEqual(at(0, 0));
  });
});

describe('the cursor on the sheet', () => {
  const rect = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
  const bar = (index: number, x: number, y: number, beats: number) => ({
    index,
    realBounds: rect(x, y, 100, 50),
    bars: [
      {
        realBounds: rect(x, y, 100, 50),
        beats: Array.from({ length: beats }, (_, i) => ({
          beat: { index: i, voice: { index: 0 } },
          onNotesX: x + 20 + i * 30,
          realBounds: rect(x + i * 30, y, 30, 50),
        })),
      },
    ],
  });
  const drawn: Drawn = { staffSystems: [{ bars: [bar(0, 0, 100, 2), bar(1, 100, 100, 1)] }, { bars: [bar(2, 0, 300, 2)] }] };

  it('is where the beat was drawn, on the line of its string', () => {
    expect(placeOf(drawn, at(1, 0, 5), 6)).toMatchObject({ x: 120, y: 100 });
    expect(placeOf(drawn, at(1, 0, 0), 6)).toMatchObject({ x: 120, y: 150 });
    expect(placeOf(drawn, at(1, 1), 6)).toBeUndefined();
  });

  it('goes to the nearest beat and string of the row that was tapped', () => {
    expect(cursorAt(drawn, 55, 111, 6)).toEqual(at(0, 1, 4));
    expect(cursorAt(drawn, 115, 90, 6)).toEqual(at(1, 0, 5));
    expect(cursorAt(drawn, 0, 400, 6)).toEqual(at(2, 0, 0));
    expect(cursorAt({ staffSystems: [] }, 0, 0, 6)).toBeUndefined();
    // nothing drawn of a second voice
    expect(cursorAt(drawn, 55, 111, 6, 1)).toBeUndefined();
    expect(placeOf(drawn, at(1, 0, 5), 6, 1)).toBeUndefined();
  });
});
