import { describe, expect, it } from 'vitest';
import { BEATS, noteAt, notesOf, ROWS, STEP, swingOf, tapStep, withLength, withSwing } from '@/plugins/builtin/beat-maker/steps';

const row = (id: string) => ROWS.find((r) => r.id === id)!;

describe('beat maker', () => {
  it('a tap sets a step, another stroke changes it, the same clears it – other notes stay', () => {
    const by = { tick: 3 * STEP, durationTicks: STEP, pitch: 60, velocity: 90 };
    const set = tapStep([by], row('snare'), 4, 'normal', 0);
    expect(set).toHaveLength(2);
    expect(noteAt(set, row('snare'), 4)).toMatchObject({ tick: 4 * STEP, pitch: 38, velocity: 100 });
    const hard = tapStep(set, row('snare'), 4, 'accent', 0);
    expect(hard).toHaveLength(2);
    expect(noteAt(hard, row('snare'), 4)!.velocity).toBe(125);
    expect(tapStep(hard, row('snare'), 4, 'accent', 0)).toEqual([by]);
  });

  it('finds notes beside their step, and those of another drum of the row', () => {
    const played = [{ tick: 2 * STEP - 40, durationTicks: STEP, pitch: 35, velocity: 100 }];
    expect(noteAt(played, row('kick'), 2)).toBe(played[0]);
    expect(tapStep(played, row('kick'), 2, 'normal', 0)).toEqual([]);
  });

  it('swing moves every second step and is read back from the notes', () => {
    const straight = [0, 1, 2, 3].flatMap((step) => tapStep([], row('hat'), step, 'normal', 0));
    const swung = withSwing(straight, 50);
    expect(swung.map((n) => n.tick)).toEqual([0, STEP + 40, 2 * STEP, 3 * STEP + 40]);
    expect(swingOf(swung)).toBe(50);
    expect(withSwing(swung, 0)).toEqual(straight);
  });

  it('two bars repeat the first, one bar keeps it', () => {
    const rock = notesOf(BEATS[0]);
    const two = withLength(rock, 16, 32);
    expect(two).toHaveLength(rock.length * 2);
    expect(withLength(two, 32, 16)).toEqual(rock);
  });

  it('every beat to begin with is one bar of sixteen steps', () => {
    for (const beat of BEATS) {
      expect(Object.values(beat.rows).every((steps) => steps.length === 16)).toBe(true);
      // also the last step, late by its swing, is over with the bar
      expect(notesOf(beat).every((n) => n.tick + n.durationTicks <= 16 * STEP)).toBe(true);
      expect(swingOf(notesOf(beat))).toBe(beat.id === 'hiphop' ? beat.swing : 0);
    }
  });
});
