import { describe, expect, it } from 'vitest';
import { CIRCLE_OF_FIFTHS, keyChords, keyFor, keyName, keyScale, keySignature, keysWithNotes, parseKey, relativeKey } from '@/theory/keys';

const names = (text: string) => keyScale(parseKey(text)!).map((n) => n.name);
const chords = (text: string) => keyChords(parseKey(text)!).map((c) => `${c.roman}:${c.symbol}`);

describe('keys', () => {
  it('spells every scale with each letter once', () => {
    expect(names('C')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(names('F#')).toEqual(['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#']);
    expect(names('Gb')).toEqual(['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F']);
    expect(names('Am')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    expect(names('Ebm')).toEqual(['Eb', 'F', 'Gb', 'Ab', 'Bb', 'Cb', 'Db']);
    expect(names('C#m')).toEqual(['C#', 'D#', 'E', 'F#', 'G#', 'A', 'B']);
  });

  it('builds the chords on each degree', () => {
    expect(chords('C')).toEqual(['I:C', 'ii:Dm', 'iii:Em', 'IV:F', 'V:G', 'vi:Am', 'vii°:Bdim']);
    expect(chords('Am')).toEqual(['i:Am', 'ii°:Bdim', 'III:C', 'iv:Dm', 'v:Em', 'VI:F', 'VII:G']);
    expect(chords('Eb').map((c) => c.split(':')[1])).toEqual(['Eb', 'Fm', 'Gm', 'Ab', 'Bb', 'Cm', 'Ddim']);
    expect(keyChords(parseKey('G')!)[4]!.pcs).toEqual([2, 6, 9]);
  });

  it('counts the key signature and finds the relative key', () => {
    const signatures = CIRCLE_OF_FIFTHS.map((k) => `${keyName(k)}${keySignature(k)}`);
    expect(signatures).toEqual(['C0', 'G1', 'D2', 'A3', 'E4', 'B5', 'F#6', 'Db-5', 'Ab-4', 'Eb-3', 'Bb-2', 'F-1']);
    expect(keyName(relativeKey(parseKey('C')!))).toBe('Am');
    expect(keyName(relativeKey(parseKey('F#m')!))).toBe('A');
    expect(keyName(keyFor(3, 'minor'))).toBe('Ebm');
    expect(parseKey('H')).toBeUndefined();
    expect(keyName(parseKey('B♭m')!)).toBe('Bbm');
  });

  it('finds the keys that hold a set of notes', () => {
    // D E F# G# A: only A major (F# minor) holds them all – as in the sheet
    const [best, next] = keysWithNotes([2, 4, 6, 8, 9]);
    expect(keyName(best!.key)).toBe('A');
    expect(best!.outside).toEqual([]);
    expect(next!.outside.length).toBe(1);
    // C E G fits C, F and G major; C wins as it has no ♯ or ♭
    expect(
      keysWithNotes([0, 4, 7])
        .filter((f) => !f.outside.length)
        .map((f) => keyName(f.key)),
    ).toEqual(['C', 'G', 'F']);
  });
});
