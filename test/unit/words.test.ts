import { describe, expect, it } from 'vitest';
import type { Notes } from '@/plugins/builtin/notation-editor/staffEdit';
import {
  keepWords,
  textToWords,
  wordsAfterRemoval,
  wordsAfterRepeat,
  wordsToText,
  type Words,
} from '@/plugins/builtin/notation-editor/words';
import { syllablesOf } from '@/project/lyrics';

const Q = 960;
const notes = (...ticks: number[]): Notes => ticks.map((tick) => ({ tick, durationTicks: Q, pitch: 60, velocity: 80 }));
const FIVE = notes(0, Q, 2 * Q, 3 * Q, 4 * Q);
const said = (words: Words) => words.map((w) => [w.tick / Q, w.text]);

describe('words under notes', () => {
  it.each(['Hal-le-lu-ja, Herr', 'Son-ne\nscheint heut', '_ Son- _ ne', 'in~der Welt', 'Lied', '', 'E‑Mail an dich'])(
    '%j comes back as it was typed',
    (text) => {
      const { words, left } = textToWords(FIVE, text);
      expect(left).toEqual([]);
      expect(wordsToText(FIVE, words)).toBe(text);
    },
  );

  it('a syllable on each note, "_" leaves one out, the rest waits', () => {
    const { words, left } = textToWords(FIVE, 'Hal-le _ lu -\nja und noch');
    expect(said(words)).toEqual([
      [0, 'Hal'],
      [1, 'le '],
      [3, 'lu '],
      [4, 'ja '],
    ]);
    expect(words.map((w) => !!w.line)).toEqual([true, false, false, true]);
    expect(left).toEqual(['und', 'noch']);
    expect(said(textToWords(FIVE, 'E‑Mail').words)).toEqual([[0, 'E-Mail ']]);
  });

  it('a chord has one word; notes played freely have it at their own time', () => {
    const free = notes(10, 10, 950);
    const { words } = textToWords(free, 'so nah');
    expect(words.map((w) => w.tick)).toEqual([10, 950]);
    expect(wordsToText(free, words)).toBe('so nah');
    // written anew on the beat, the words go along
    expect(keepWords(words, free, notes(0, Q)).map((w) => w.tick)).toEqual([0, Q]);
    expect(keepWords(words, free, free)).toBe(words);
  });

  it('move with their bars', () => {
    const { words } = textToWords(FIVE, 'a b c d e');
    expect(said(wordsAfterRepeat(words, FIVE, 0, 2 * Q))).toEqual([
      [0, 'a '],
      [1, 'b '],
      [4, 'c '],
      [5, 'd '],
      [6, 'e '],
    ]);
    expect(said(wordsAfterRemoval(words, FIVE, Q, 3 * Q))).toEqual([
      [0, 'a '],
      [1, 'd '],
      [2, 'e '],
    ]);
  });

  it('an empty line begins the next verse, on the first note again', () => {
    const text = 'Hal-le-lu-ja\nHerr\n\nSin-get _ dem\n\nzwei';
    const { words, left } = textToWords(FIVE, `\n${text}\n\n`);
    expect(left).toEqual([]);
    expect(words.filter((w) => w.verse === 2).map((w) => [w.tick / Q, w.text, !!w.line])).toEqual([
      [0, 'Sin', true],
      [1, 'get ', false],
      [3, 'dem ', false],
    ]);
    expect(wordsToText(FIVE, words)).toBe(text);
    // each verse ends its own words
    expect(wordsToText(FIVE, syllablesOf(words))).toBe(text);
    expect(textToWords(FIVE, 'a b c d e f\n\ng').left).toEqual(['f']);
  });

  it('karaoke files put the space before the next word', () => {
    const lyrics = [' hey', 'Oh', ' sing', 'ing'].map((text, i) => ({ tick: [3, 0, 1, 2][i]! * Q, text }));
    expect(wordsToText(FIVE, syllablesOf(lyrics))).toBe('Oh sing-ing hey');
  });
});
