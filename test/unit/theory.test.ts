import { describe, expect, it } from 'vitest';
import { centsBetween, frequencyToMidi, midiToFrequency, nearestNote, noteName, parseNote } from '@/theory/notes';
import { findTuning, INSTRUMENTS, nearestString, TUNINGS, tuningsOf } from '@/theory/tunings';

describe('notes', () => {
  it('converts MIDI numbers and frequencies', () => {
    expect(midiToFrequency(69)).toBe(440);
    expect(midiToFrequency(40)).toBeCloseTo(82.407, 3); // low E of a guitar
    expect(midiToFrequency(69, 442)).toBe(442);
    expect(frequencyToMidi(440)).toBe(69);
    expect(frequencyToMidi(midiToFrequency(28))).toBeCloseTo(28, 10);
  });

  it('measures cents', () => {
    expect(centsBetween(880, 440)).toBeCloseTo(1200, 10);
    expect(centsBetween(midiToFrequency(69.1), 440)).toBeCloseTo(10, 10);
    expect(centsBetween(430, 440)).toBeLessThan(0);
  });

  it('names and parses notes', () => {
    expect(noteName(60)).toBe('C4');
    expect(noteName(40)).toBe('E2');
    expect(noteName(66)).toBe('F#4');
    expect(noteName(23)).toBe('B0');
    expect(parseNote('E2')).toBe(40);
    expect(parseNote('f#3')).toBe(54);
    expect(parseNote('Bb1')).toBe(34);
    expect(parseNote('Cb4')).toBe(59);
    expect(parseNote('H2')).toBeUndefined();
    expect(parseNote('E')).toBeUndefined();
  });

  it('finds the nearest note and how far off a frequency is', () => {
    const slightlySharpA = nearestNote(midiToFrequency(69.07));
    expect(slightlySharpA).toMatchObject({ midi: 69, name: 'A4', frequency: 440 });
    expect(slightlySharpA.cents).toBeCloseTo(7, 10);
    expect(nearestNote(midiToFrequency(39.6)).name).toBe('E2');
    expect(nearestNote(midiToFrequency(39.6)).cents).toBeCloseTo(-40, 10);
    // At A4 = 442 Hz, 440 Hz is about 7.85 cents flat.
    expect(nearestNote(440, 442).cents).toBeCloseTo(-7.85, 2);
  });
});

describe('tunings', () => {
  it('has unique ids and a standard tuning for each of the 14 instruments', () => {
    expect(new Set(TUNINGS.map((t) => t.id)).size).toBe(TUNINGS.length);
    expect(INSTRUMENTS).toHaveLength(14);
    for (const instrument of INSTRUMENTS) {
      expect(tuningsOf(instrument).length, instrument).toBeGreaterThan(0);
    }
    expect(tuningsOf('guitar-6').map((t) => t.id)[0]).toBe('guitar-standard');
  });

  it('spells the standard tuning of every instrument', () => {
    const names = (instrument: (typeof INSTRUMENTS)[number]) => tuningsOf(instrument)[0]!.strings.map(noteName).join(' ');
    expect(names('guitar-7')).toBe('B1 E2 A2 D3 G3 B3 E4');
    expect(names('guitar-12')).toBe('E3 E2 A3 A2 D4 D3 G4 G3 B3 B3 E4 E4');
    expect(names('violin')).toBe('G3 D4 A4 E5');
    expect(names('viola')).toBe('C3 G3 D4 A4');
    expect(names('cello')).toBe('C2 G2 D3 A3');
    expect(names('cavaquinho')).toBe('D4 G4 B4 D5');
    expect(names('mandolin')).toBe('G3 D4 A4 E5');
    expect(names('balalaika')).toBe('E4 E4 A4');
    expect(names('banjo-4')).toBe('C3 G3 D4 A4');
    expect(names('banjo-5')).toBe('G4 D3 G3 B3 D4');
  });

  it('spells the standard tunings correctly', () => {
    expect(findTuning('guitar-standard')!.strings.map(noteName)).toEqual(['E2', 'A2', 'D3', 'G3', 'B3', 'E4']);
    expect(findTuning('guitar-dadgad')!.strings.map(noteName)).toEqual(['D2', 'A2', 'D3', 'G3', 'A3', 'D4']);
    expect(findTuning('bass-5')!.strings.map(noteName)).toEqual(['B0', 'E1', 'A1', 'D2', 'G2']);
    expect(findTuning('ukulele-standard')!.strings.map(noteName)).toEqual(['G4', 'C4', 'E4', 'A4']);
    expect(findTuning('nope')).toBeUndefined();
  });

  it('finds the string a frequency belongs to', () => {
    const standard = findTuning('guitar-standard')!;
    const flatA = nearestString(midiToFrequency(44.8), standard);
    expect(flatA).toMatchObject({ index: 1, midi: 45 });
    expect(flatA.cents).toBeCloseTo(-20, 10);
    expect(nearestString(midiToFrequency(64), standard).index).toBe(5);
    // Drop D: a low D is the sixth string, not a badly tuned E.
    expect(nearestString(midiToFrequency(38), findTuning('guitar-drop-d')!)).toMatchObject({ index: 0, cents: 0 });
  });
});
