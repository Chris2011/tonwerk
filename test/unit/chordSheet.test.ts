import { describe, expect, it } from 'vitest';
import { blocks, segments } from '../../plugins/chord-sheets/src/sheet';

const lyrics = (text: string, chords: { at: number; chord: string }[]) => ({ type: 'lyrics' as const, text, chords });
const tab = (text: string) => ({ type: 'tab' as const, text, chords: [] });

describe('chord sheet', () => {
  it('cuts a lyrics line into pieces, each with the chord that starts over it', () => {
    expect(
      segments(
        lyrics('Light the lantern on the hill,', [
          { at: 18, chord: 'F' },
          { at: 0, chord: 'Am' },
        ]),
      ),
    ).toEqual([
      { chord: 'Am', text: 'Light the lantern ' },
      { chord: 'F', text: 'on the hill,' },
    ]);
    expect(segments(lyrics('So go', [{ at: 3, chord: 'G' }]))).toEqual([{ text: 'So ' }, { chord: 'G', text: 'go' }]);
    // chords standing alone or past the words
    expect(
      segments(
        lyrics('', [
          { at: 0, chord: 'C' },
          { at: 1, chord: 'G' },
        ]),
      ),
    ).toEqual([
      { chord: 'C', text: '' },
      { chord: 'G', text: '' },
    ]);
  });

  it('keeps tab lines that follow each other in one block', () => {
    const heading = { type: 'heading' as const, text: 'Intro', chords: [] };
    expect(blocks([heading, tab('e|--0--|'), tab('B|--1--|'), heading, tab('G|--2--|')])).toEqual([
      { kind: 'line', line: heading },
      { kind: 'tab', lines: ['e|--0--|', 'B|--1--|'] },
      { kind: 'line', line: heading },
      { kind: 'tab', lines: ['G|--2--|'] },
    ]);
  });
});
