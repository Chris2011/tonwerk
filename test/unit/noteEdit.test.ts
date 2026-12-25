import { describe, expect, it } from 'vitest';
import {
  articulationOf,
  chosenOrAll,
  isBlack,
  moveNotes,
  noteName,
  quantiseNotes,
  removeNotes,
  resizeNotes,
  setArticulation,
  setVelocity,
} from '@/plugins/builtin/piano-roll/noteEdit';

const notes = [
  { tick: 0, durationTicks: 480, pitch: 60, velocity: 100 },
  { tick: 500, durationTicks: 240, pitch: 64, velocity: 80 },
  { tick: 1000, durationTicks: 240, pitch: 127, velocity: 60 },
];
const two = new Set([0, 1]);

describe('editing notes', () => {
  it('moves the chosen notes together, never before the clip or off the keyboard', () => {
    expect(
      moveNotes(notes, two, 100, 2)
        .slice(0, 2)
        .map((n) => [n.tick, n.pitch]),
    ).toEqual([
      [100, 62],
      [600, 66],
    ]);
    expect(moveNotes(notes, two, -300, 0).map((n) => n.tick)).toEqual([0, 500, 1000]);
    expect(moveNotes(notes, new Set([1, 2]), 0, 5).map((n) => n.pitch)).toEqual([60, 64, 127]);
    expect(moveNotes(notes, two, 0, -100).map((n) => n.pitch)).toEqual([0, 4, 127]);
  });

  it('lengthens and shortens, never below the shortest', () => {
    expect(resizeNotes(notes, two, -400, 60).map((n) => n.durationTicks)).toEqual([80, 60, 240]);
  });

  it('quantises the starts of the chosen notes – or of all', () => {
    const snap = (tick: number) => Math.round(tick / 480) * 480;
    expect(quantiseNotes(notes, chosenOrAll(notes, new Set()), snap).map((n) => n.tick)).toEqual([0, 480, 960]);
    expect(quantiseNotes(notes, new Set([2]), snap).map((n) => n.tick)).toEqual([0, 500, 960]);
  });

  it('sets velocities within 1–127 and removes notes', () => {
    expect(setVelocity(notes, two, 300).map((n) => n.velocity)).toEqual([127, 127, 60]);
    expect(setVelocity(notes, two, -3).map((n) => n.velocity)).toEqual([1, 1, 60]);
    expect(removeNotes(notes, two)).toEqual([notes[2]]);
  });

  it('sets how notes are played, and takes it away again', () => {
    const short = setArticulation(notes, two, 'staccato');
    expect(short.map((n) => n.articulation)).toEqual(['staccato', 'staccato', undefined]);
    expect(articulationOf(short, two)).toBe('staccato');
    expect(articulationOf(short, new Set([0, 2]))).toBeUndefined();
    expect(setArticulation(short, two, 'normal')).toEqual(notes);
  });

  it('names notes, middle C as C4', () => {
    expect([60, 61, 69, 0].map(noteName)).toEqual(['C4', 'C♯4', 'A4', 'C-1']);
    expect([60, 61, 70].map(isBlack)).toEqual([false, true, true]);
  });
});
