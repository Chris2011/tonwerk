import { describe, expect, it } from 'vitest';
import { ChordTracker, createChroma, recognizeChord } from '@/analysis/chroma';
import { chordName, chordPitchClasses } from '@/theory/chords';
import { midiToFrequency } from '@/theory/notes';
import { pluckedString, SAMPLE_RATE, whiteNoise } from '../fixtures/signals';

const SIZE = 8192;
const chroma = createChroma(SIZE, SAMPLE_RATE);

/** A strummed chord: one plucked string per note, slightly staggered, like a guitar. */
function strum(midis: number[]): Float32Array {
  const out = new Float32Array(SIZE);
  midis.forEach((midi, k) => {
    const string = pluckedString(midiToFrequency(midi), SIZE + 200, { noise: 0.002, seed: midi });
    for (let i = 0; i < SIZE; i++) {
      out[i]! += 0.6 * string[i + k * 20]!;
    }
  });
  return out;
}

const name = (samples: Float32Array) => {
  const guess = recognizeChord(chroma(samples));
  return guess ? chordName(guess) : null;
};

describe('chords in theory', () => {
  it('names triads and knows their notes', () => {
    expect(chordName({ root: 4, quality: 'minor' })).toBe('Em');
    expect(chordName({ root: 6, quality: 'major' })).toBe('F#');
    expect(chordPitchClasses({ root: 4, quality: 'minor' })).toEqual([4, 7, 11]);
    expect(chordPitchClasses({ root: 9, quality: 'major' })).toEqual([9, 1, 4]);
  });
});

describe('chord recognition (chroma)', () => {
  it('recognises the first open guitar chords', () => {
    expect(name(strum([40, 47, 52, 55, 59, 64]))).toBe('Em'); // E2 B2 E3 G3 B3 E4
    expect(name(strum([48, 52, 55, 60, 64]))).toBe('C'); // C3 E3 G3 C4 E4
    expect(name(strum([43, 47, 50, 55, 59, 67]))).toBe('G'); // G2 B2 D3 G3 B3 G4
    expect(name(strum([50, 57, 62, 66]))).toBe('D'); // D3 A3 D4 F#4
    expect(name(strum([45, 52, 57, 60, 64]))).toBe('Am'); // A2 E3 A3 C4 E4
  });

  it('tells E major from E minor – only G against G#', () => {
    expect(name(strum([40, 47, 52, 56, 59, 64]))).toBe('E');
    expect(name(strum([40, 47, 52, 55, 59, 64]))).toBe('Em');
  });

  it('names no chord in noise or silence', () => {
    expect(name(whiteNoise(SIZE, 0.3))).toBeNull();
    expect(name(new Float32Array(SIZE))).toBeNull();
  });
});

describe('ChordTracker', () => {
  it('counts a chord after it won three times in a row, and lets go on silence', () => {
    const em = { root: 4, quality: 'minor' as const, score: 0.9 };
    const c = { root: 0, quality: 'major' as const, score: 0.9 };
    const tracker = new ChordTracker(3);
    expect(tracker.push(em)).toBeNull();
    expect(tracker.push(em)).toBeNull();
    expect(tracker.push(em)?.root).toBe(4);
    expect(tracker.push(c)?.root).toBe(4); // one stray guess does not switch
    expect(tracker.push(null)).toBeNull();
  });
});
