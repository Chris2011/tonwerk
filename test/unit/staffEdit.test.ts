import { describe, expect, it } from 'vitest';
import * as edit from '@/plugins/builtin/notation-editor/staffEdit';
import { drumOn, padOf, PADS } from '@/plugins/builtin/notation-editor/drums';
import { letterNear, lineOf, pitchOf, spotOf, tapAt, type DrawnStaff } from '@/plugins/builtin/notation-editor/staffPlace';

const Q = 960;
const BAR = 4 * Q;
const note = (tick: number, durationTicks: number, pitch: number) => ({ tick, durationTicks, pitch, velocity: 80 });
const read = (notes: edit.Notes) =>
  [...notes].sort((a, b) => a.tick - b.tick || a.pitch - b.pitch).map((n) => `${n.tick / Q}+${n.durationTicks / Q} ${n.pitch}`);

describe('notes on a staff, edited', () => {
  it('a note takes the place of what was there and ends what sounds into it', () => {
    const notes = [note(0, 2 * Q, 60), note(2 * Q, Q, 62), note(3 * Q, Q, 64)];
    expect(read(edit.put(notes, Q, 67, 2 * Q))).toEqual(['0+1 60', '1+2 67', '3+1 64']);
  });

  it('finds freely played notes where they are drawn and leaves the others as played', () => {
    const played = [note(13, 900, 60), note(970, 940, 64)];
    expect(edit.chordAt(played, Q)).toEqual([played[1]]);
    expect(edit.remove(played, { tick: Q })).toEqual([played[0]]);
  });

  it('builds a chord note by note; the same note again goes', () => {
    const chord = edit.toggle(edit.toggle([], 0, 60, Q), 0, 64, 2 * Q);
    expect(read(chord)).toEqual(['0+1 60', '0+1 64']);
    expect(read(edit.toggle(chord, 0, 60, Q))).toEqual(['0+1 64']);
    expect(read(edit.setLength(chord, 0, 2 * Q))).toEqual(['0+2 60', '0+2 64']);
  });

  it('moves one note of a chord, but not onto another', () => {
    const chord = [note(0, Q, 60), note(0, Q, 61)];
    expect(edit.transpose(chord, { tick: 0, pitch: 60 }, 1)).toBeUndefined();
    expect(read(edit.transpose(chord, { tick: 0, pitch: 61 }, 1)!)).toEqual(['0+1 60', '0+1 62']);
    expect(read(edit.transpose(chord, { tick: 0 }, 12)!)).toEqual(['0+1 72', '0+1 73']);
  });

  it('goes from note to note, and through silence by a length', () => {
    const notes = [note(0, Q, 60), note(3 * Q, Q, 62)];
    expect(edit.forward(notes, 0, Q)).toBe(Q);
    expect(edit.forward(notes, Q, BAR)).toBe(3 * Q);
    expect(edit.back(notes, 3 * Q, Q)).toBe(2 * Q);
    expect(edit.back(notes, 2 * Q, BAR)).toBe(Q);
    expect(edit.back(notes, Q, Q)).toBe(0);
    expect(edit.back(notes, 0, Q)).toBe(0);
  });

  it('repeats a bar and takes one out', () => {
    const notes = [note(0, Q, 60), note(BAR, Q, 62)];
    const twice = edit.repeatBar(notes, 0, BAR);
    expect(read(twice)).toEqual(['0+1 60', '4+1 60', '8+1 62']);
    expect(read(edit.removeBar(twice, 0, BAR))).toEqual(['0+1 60', '4+1 62']);
  });

  it('knows how a length is written, and turns articulations on and off', () => {
    expect(edit.lengthOf(1.5 * Q)).toEqual({ duration: 4, dotted: true });
    expect(edit.lengthOf(1.25 * Q)).toEqual({ duration: 4, dotted: false });
    const short = edit.articulate([note(0, Q, 60)], { tick: 0 }, 'staccato');
    expect(short[0]!.articulation).toBe('staccato');
    expect(edit.articulate(short, { tick: 0 }, 'staccato')).toEqual([note(0, Q, 60)]);
  });
});

describe('triplets and loudness on a staff', () => {
  const T = Q / 3;
  const three = [60, 62, 64].reduce<edit.Notes>((notes, pitch, i) => edit.put(notes, i * T, pitch, T), []);

  it('finds the notes of a triplet and knows their length', () => {
    expect(edit.chordAt(three, T).map((n) => n.pitch)).toEqual([62]);
    expect(edit.forward(three, T, Q)).toBe(2 * T);
    expect(edit.back(three, Q, Q)).toBe(2 * T);
    expect(edit.lengthOf(T)).toEqual({ duration: 8, dotted: false, triplet: true });
    expect(edit.lengthOf(2 * T)).toEqual({ duration: 4, dotted: false, triplet: true });
    expect(edit.ticksOf({ duration: 8, dotted: false, triplet: true })).toBe(T);
  });

  it('needs a beat of its own: straight notes beside it go', () => {
    const eighths = [note(0, Q / 2, 60), note(Q / 2, Q / 2, 62), note(Q, Q, 64)];
    expect(edit.put(eighths, 0, 67, T).map((n) => n.pitch)).toEqual([64, 67]);
    expect(edit.fits(Q / 2, T)).toBe(false);
    expect(edit.fits(T, T)).toBe(true);
    expect(edit.settle(T + Q / 2, Q / 2)).toBe(Q);
    expect(edit.possible({ duration: 2, dotted: true, triplet: true })).toEqual({ duration: 2, dotted: true });
  });

  it('writes on as loud as before, and changes up to the next written level', () => {
    const loud = (notes: edit.Notes) => [...notes].sort((a, b) => a.tick - b.tick).map((n) => n.velocity);
    const soft = edit.setLevel(three, T, 2);
    expect(loud(soft)).toEqual([78, 50, 50]);
    expect(loud(edit.put(soft, Q, 65, Q))).toEqual([78, 50, 50, 50]);
    expect(loud(edit.setLevel(soft, 0, 5))).toEqual([92, 50, 50]);
    // played music has no written levels
    expect(loud(edit.setLevel([note(0, Q, 60), { ...note(Q, Q, 60), velocity: 101 }], 0, 5))).toEqual([92, 92]);
  });
});

describe('triplets of sixteenths on a staff', () => {
  const S = Q / 6;
  const run = [0, 1, 2].reduce<edit.Notes>((all, i) => edit.put(all, i * S, 60 + i, S), []);

  it('three fill an eighth, and the beat goes on straight', () => {
    expect(edit.lengthOf(S)).toEqual({ duration: 16, dotted: false, triplet: true });
    expect(edit.ticksOf({ duration: 16, dotted: false, triplet: true })).toBe(S);
    expect([0, S, 2 * S].map((tick) => edit.chordAt(run, tick)[0]?.pitch)).toEqual([60, 61, 62]);
    expect(edit.forward(run, 2 * S, S)).toBe(Q / 2);
    const all = edit.put(run, Q / 2, 65, Q / 2);
    expect(edit.chordAt(all, Q / 2)[0]?.pitch).toBe(65);
    expect(edit.chordAt(all, S)[0]?.pitch).toBe(61);
  });

  it('straight sixteenths in the same eighth go, those beside it stay', () => {
    const straight = [0, 1, 2, 3].map((i) => note((i * Q) / 4, Q / 4, 70 + i));
    expect(edit.put(straight, 0, 60, S).map((n) => n.pitch)).toEqual([72, 73, 60]);
  });

  it('knows its places', () => {
    expect([0, S, 2 * S, Q / 2, Q - S].map((tick) => edit.fits(tick, S))).toEqual([true, true, true, true, true]);
    expect(edit.fits(Q / 4, S)).toBe(false);
    // an eighth after the first sixteenth, but not across the middle of the beat
    expect(edit.fits(S, 2 * S)).toBe(true);
    expect(edit.fits(Q - S, 2 * S)).toBe(false);
    expect(edit.settle(Q / 4 + S, S)).toBe(Q / 2);
    expect(edit.back([], Q / 2, S)).toBe(2 * S);
  });
});

describe('drums on a staff', () => {
  const E = Q / 2;
  const kicks = [note(0, Q, 36), note(2 * Q, Q, 36)];

  it('a hit joins what is there and ends nothing', () => {
    const both = edit.hit(edit.hit(kicks, 0, 42, E), E, 42, E);
    expect(read(both)).toEqual(['0+1 36', '0+0.5 42', '0.5+0.5 42', '2+1 36']);
    expect(edit.hit(both, 0, 42, E)).toBe(both);
  });

  it('goes on and back by a length, but past no hit', () => {
    expect(edit.step(kicks, 0, E)).toBe(E);
    expect(edit.step(kicks, 0, 4 * Q)).toBe(2 * Q);
    expect(edit.step(kicks, 2 * Q, -E)).toBe(1.5 * Q);
    expect(edit.step(kicks, 2 * Q, -4 * Q)).toBe(0);
    expect(edit.step([], 0, -E)).toBe(0);
  });

  it('a line means its drum, and every drum stands where it is tapped', () => {
    expect([-1, 3, 7, 8, 20].map(drumOn)).toEqual([42, 38, 36, 36, 44]);
    expect(PADS.map((p) => padOf(drumOn(p.line))!.line)).toEqual(PADS.map((p) => p.line));
    expect(padOf(35)?.id).toBe('kick');
    expect(padOf(56)).toBeUndefined();
  });
});

describe('the staff on paper', () => {
  const beat = (x: number, start: number, ticks: number, notes: [number, number][] = []) => ({
    onNotesX: x,
    beat: { absolutePlaybackStart: start, playbackDuration: ticks },
    notes: notes.map(([realValue, y]) => ({ note: { realValue }, noteHeadBounds: { x, y: y - 5, w: 10, h: 10 } })),
  });
  // treble clef, lines 10 apart from y 100: a quarter B4 (middle line), then a rest of three quarters
  const sheet = (clef: number, clefOttava: number): DrawnStaff => ({
    staffSystems: [
      {
        bars: [
          {
            bars: [
              {
                realBounds: { x: 0, y: 100, w: 400, h: 40 },
                bar: { clef, clefOttava },
                beats: [beat(50, 0, Q, [[71, 120]]), beat(100, Q, 3 * Q)],
              },
            ],
          },
        ],
      },
    ],
  });
  const treble = sheet(4, 2);
  const C = [0, 0, 0, 0, 0, 0, 0];

  it('a tap means the note there, or a line and a time in silence', () => {
    expect(tapAt(treble, 52, 121, Q)).toMatchObject({ tick: 0, pitch: 71 });
    const free = tapAt(treble, 205, 130, Q)!;
    expect(free).toEqual({ staff: 0, tick: 2 * Q, step: pitchOfStep(67) });
    expect(pitchOf(free.step, C)).toBe(67);
    // drums: between the notes too, and the lines have no pitch
    expect(tapAt(treble, 78, 115, Q / 2, true)).toEqual({ staff: 0, tick: Q / 2, step: 42 });
    expect(lineOf(42)).toBe(3);
    // one ledger line below: middle C
    expect(pitchOf(tapAt(treble, 100, 150, Q)!.step, C)).toBe(60);
  });

  it('bass and guitar clefs, and the sharps of the key', () => {
    expect(pitchOf(tapAt(sheet(3, 2), 100, 100, Q)!.step, C)).toBe(57);
    expect(pitchOf(tapAt(sheet(4, 3), 100, 100, Q)!.step, C)).toBe(65);
    expect(pitchOf(tapAt(treble, 100, 100, Q)!.step, [0, 0, 0, 1, 0, 0, 0])).toBe(78);
    expect(letterNear(6, 60, C)).toBe(59);
  });

  it('shows a time inside a rest as far along as it is', () => {
    expect(spotOf(treble, 0, 71)).toEqual({ x: 50, top: 100, height: 40, y: 120 });
    expect(spotOf(treble, 2 * Q)).toEqual({ x: 200, top: 100, height: 40 });
    expect(spotOf(treble, BAR)).toBeUndefined();
  });
});

/** The step of a white key, counted by hand: seven an octave. */
function pitchOfStep(pitch: number): number {
  return Math.floor(pitch / 12) * 7 + [0, 2, 4, 5, 7, 9, 11].indexOf(pitch % 12);
}
