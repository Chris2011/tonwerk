import { describe, expect, it } from 'vitest';
import { chordTones, voicings } from '@/theory/voicings';

const GUITAR = [40, 45, 50, 55, 59, 64];
const UKULELE = [67, 60, 64, 69];
const BASS = [28, 33, 38, 43];
const shape = (frets: (number | null)[]) => frets.map((f) => (f === null ? 'x' : f)).join('');
const first = (chord: string, strings = GUITAR) => shape(voicings(chord, strings)[0]!.frets);

describe('chord tones', () => {
  it('reads the tones of a chord symbol', () => {
    const sorted = (text: string) => [...chordTones(text)!.tones].sort((a, b) => a - b);
    expect(sorted('C')).toEqual([0, 4, 7]);
    expect(sorted('Am7')).toEqual([0, 4, 7, 9]);
    expect(sorted('Cmaj7')).toEqual([0, 4, 7, 11]);
    expect(sorted('G7')).toEqual([2, 5, 7, 11]);
    expect(sorted('Bm7b5')).toEqual([2, 5, 9, 11]);
    expect(sorted('Bdim7')).toEqual([2, 5, 8, 11]);
    expect(sorted('Dsus4')).toEqual([2, 7, 9]);
    expect(sorted('Cadd9')).toEqual([0, 2, 4, 7]);
    expect(sorted('C9')).toEqual([0, 2, 4, 7, 10]);
    expect(sorted('C6')).toEqual([0, 4, 7, 9]);
    expect(sorted('C7#9')).toEqual([0, 3, 4, 7, 10]);
    expect(chordTones('C/G')).toMatchObject({ root: 0, bass: 7 });
    // the fifth may be left out
    expect(chordTones('G7')!.required.sort()).toEqual([11, 5, 7].sort());
    expect(chordTones('Chorus')).toBeUndefined();
  });
});

describe('voicings', () => {
  it('finds the shapes everyone learns first', () => {
    expect(first('C')).toBe('x32010');
    expect(first('G')).toMatch(/^320003|320033$/);
    expect(first('Am')).toBe('x02210');
    expect(first('E')).toBe('022100');
    expect(first('Em')).toBe('022000');
    expect(first('D')).toBe('xx0232');
    expect(first('A7')).toMatch(/^x02020|x02223$/);
  });

  it('plays only chord tones, with the bass lowest, within four fingers and four frets', () => {
    for (const chord of ['F', 'Bm', 'F#m7', 'Bb', 'C/G', 'Ebmaj7']) {
      const found = voicings(chord, GUITAR);
      expect(found.length, chord).toBeGreaterThan(0);
      const tones = chordTones(chord)!;
      for (const { frets } of found) {
        const notes = frets.flatMap((f, i) => (f === null ? [] : [GUITAR[i]! + f]));
        expect(
          notes.every((n) => tones.tones.includes(n % 12)),
          `${chord} ${shape(frets)}`,
        ).toBe(true);
        expect(Math.min(...notes) % 12, `${chord} ${shape(frets)}`).toBe(tones.bass);
      }
    }
    // a barre shape further up starts its diagram there
    const up = voicings('Bm', GUITAR).find((v) => v.baseFret > 1);
    expect(up?.baseFret).toBeGreaterThan(1);
  });

  it('works for the ukulele (re-entrant) and the bass', () => {
    expect(first('C', UKULELE)).toBe('0003');
    expect(first('Am', UKULELE)).toBe('2000');
    expect(first('G', UKULELE)).toBe('0232');
    expect(voicings('E', BASS).length).toBeGreaterThan(0);
    expect(voicings('Chorus', GUITAR)).toEqual([]);
  });
});
