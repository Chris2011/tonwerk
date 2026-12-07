import { describe, expect, it } from 'vitest';
import { BEGINNER_CHORDS, createChangeCounter, nextChord } from '../../plugins/chord-trainer/src/trainer';

describe('chord trainer', () => {
  it('asks for a chord of the pool, never the same twice in a row', () => {
    expect(nextChord(BEGINNER_CHORDS, undefined, () => 0)).toBe('Em');
    expect(nextChord(BEGINNER_CHORDS, 'Em', () => 0)).toBe('Am');
    expect(nextChord(BEGINNER_CHORDS, 'Dm', () => 0.999)).toBe('A');
    expect(nextChord(['G'], 'G')).toBe('G');
  });

  it('counts the changes between two chords; other chords and silence do not count', () => {
    const counter = createChangeCounter('G', 'C');
    const heard = [null, 'G', 'G', null, 'Em', 'C', 'C', 'G', 'D', 'G', 'C'];
    expect(heard.map((chord) => counter.push(chord))).toEqual([0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 3]);
    expect(counter.changes).toBe(3);
  });
});
