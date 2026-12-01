import { describe, expect, it } from 'vitest';
import { chordSymbol, isChord, parseChord, simplifyChord, transposeChord, triadOf } from '@/theory/chordSymbols';

describe('chord symbols', () => {
  it('reads root, suffix and bass as written', () => {
    expect(parseChord('Am7')).toEqual({ root: 9, suffix: 'm7', spelling: 'sharp' });
    expect(parseChord('F#m7b5')).toEqual({ root: 6, suffix: 'm7b5', spelling: 'sharp' });
    expect(parseChord('Bbsus4')).toEqual({ root: 10, suffix: 'sus4', spelling: 'flat' });
    expect(parseChord('E♭maj7')).toEqual({ root: 3, suffix: 'maj7', spelling: 'flat' });
    expect(parseChord('C/G')).toEqual({ root: 0, suffix: '', bass: 7, spelling: 'sharp' });
    expect(parseChord('D6/9')).toEqual({ root: 2, suffix: '6/9', spelling: 'sharp' });
    expect(parseChord('G7(#9)')).toMatchObject({ root: 7, suffix: '7(#9)' });
    expect(parseChord(' Cadd9 ')).toMatchObject({ root: 0, suffix: 'add9' });
  });

  it('knows many common chords and no ordinary words', () => {
    const chords = [
      'C',
      'Cm',
      'C-',
      'Cmin',
      'C7',
      'Cmaj7',
      'CM7',
      'CΔ',
      'C6',
      'Cm6',
      'C9',
      'C11',
      'C13',
      'Csus',
      'Csus2',
      'C7sus4',
      'Cdim',
      'Cdim7',
      'C°7',
      'Cø',
      'Caug',
      'C+',
      'C5',
      'Cm(maj7)',
      'C7b9',
      'Cadd2',
      'Bb/D',
      'F#/A#',
    ];
    expect(chords.filter((c) => !isChord(c))).toEqual([]);
    const words = ['Chorus', 'Bridge', 'Do', 'Am I', 'And', 'Be', 'Go', 'H', 'Cx', 'C/H', 'A/', 'E7 x', ''];
    expect(words.filter(isChord)).toEqual([]);
  });

  it('transposes, with the root’s own spelling or the one asked for', () => {
    expect(transposeChord('Am7', 2)).toBe('Bm7');
    expect(transposeChord('Bb', 2)).toBe('C');
    expect(transposeChord('Bb', 1)).toBe('B');
    expect(transposeChord('Eb', -1)).toBe('D');
    expect(transposeChord('Ab', 1)).toBe('A');
    expect(transposeChord('Db', 1, 'sharp')).toBe('D');
    expect(transposeChord('C/G', 1)).toBe('C#/G#');
    expect(transposeChord('C/G', 1, 'flat')).toBe('Db/Ab');
    expect(transposeChord('G', -7)).toBe('C');
    expect(transposeChord('Chorus', 3)).toBe('Chorus');
    expect(chordSymbol({ root: 10, suffix: 'm', spelling: 'flat' })).toBe('Bbm');
  });

  it('comes down to its triad when simplified', () => {
    expect(triadOf('m7')).toBe('minor');
    expect(triadOf('maj7')).toBe('major');
    expect(triadOf('m7b5')).toBe('diminished');
    expect(triadOf('7sus4')).toBe('sus4');
    expect(triadOf('+')).toBe('augmented');
    expect(simplifyChord('Am7')).toBe('Am');
    expect(simplifyChord('Cmaj9/E')).toBe('C');
    expect(simplifyChord('G7sus4')).toBe('Gsus4');
    expect(simplifyChord('F#m7b5')).toBe('F#dim');
    expect(simplifyChord('Bbadd9')).toBe('Bb');
    expect(simplifyChord('E5')).toBe('E5');
    expect(simplifyChord('Chorus')).toBe('Chorus');
  });
});
