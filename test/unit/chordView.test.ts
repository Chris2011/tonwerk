import { describe, expect, it } from 'vitest';
import {
  checkedView,
  createSheetViews,
  DEFAULT_VIEW,
  easiestCapo,
  keySpelling,
  shapeShift,
  shownChord,
  songSeconds,
} from '@/plugins/builtin/chord-sheets/chordView';
import { parseChord, simplifyChord, transposeChord, triadOf } from '@/theory/chordSymbols';

const theory = { parseChord, simplifyChord, transposeChord, triadOf };
const LANTERN = ['Am', 'F', 'C', 'G', 'F', 'G', 'C', 'Am', 'Dm7', 'E7sus4', 'E'];

describe('chord sheet view', () => {
  it('shows the shapes to play: transposed, with the capo taking its part, spelled and simplified', () => {
    const view = { ...DEFAULT_VIEW, transpose: 2 };
    expect(shapeShift(view)).toBe(2);
    expect(shapeShift({ ...view, capo: 2 })).toBe(0);
    // the song's own capo 2: written for capo 2, without a capo the shapes go up 2
    expect(shapeShift({ ...DEFAULT_VIEW, capo: 0 }, 2)).toBe(2);
    expect(shownChord('Am7', 2, view, theory)).toBe('Bm7');
    expect(shownChord('C', 1, { ...view, spelling: 'flat' }, theory)).toBe('Db');
    expect(shownChord('C', 0, { ...view, spelling: 'sharp' }, theory)).toBe('C');
    expect(shownChord('Cmaj9/E', 0, { ...view, simplify: true }, theory)).toBe('C');
    // without a choice: as the key moved to has it
    expect(shownChord('Am', 1, DEFAULT_VIEW, theory, 'flat')).toBe('Bbm');
    expect(shownChord('Bb', 0, DEFAULT_VIEW, theory, 'sharp')).toBe('Bb');
    expect([keySpelling(5, false), keySpelling(2, true), keySpelling(4, true), keySpelling(7, false)]).toEqual([
      'flat',
      'flat',
      'sharp',
      'sharp',
    ]);
  });

  it('suggests the capo with the most open shapes, the lower one on a tie', () => {
    expect(easiestCapo(LANTERN, DEFAULT_VIEW, 2, theory)).toBe(2);
    expect(easiestCapo(LANTERN, { ...DEFAULT_VIEW, transpose: -2 }, 2, theory)).toBe(0);
    // Bb, Eb, F: capo 1 turns them into A, D, E
    expect(easiestCapo(['Bb', 'Eb', 'F'], DEFAULT_VIEW, 0, theory)).toBe(1);
    expect(easiestCapo([], DEFAULT_VIEW, 0, theory)).toBe(0);
  });

  it('estimates how long a song lasts, for autoscroll', () => {
    const chords = { type: 'lyrics', chords: [{}] };
    const words = { type: 'lyrics', chords: [] };
    const heading = { type: 'heading', chords: [] };
    // 4 lines with chords × 2 bars × 4 beats at 120 bpm = 16 s; words-only lines half, headings nothing
    expect(songSeconds([chords, chords, chords, chords], 120)).toBe(16);
    expect(songSeconds([chords, words, words, heading], 120)).toBe(8);
    expect(songSeconds([], 100)).toBe(4.8);
    expect(songSeconds([chords])).toBe(4.8);
  });

  it('keeps views in range and per song in the storage', async () => {
    expect(checkedView({ transpose: 14, capo: -3, spelling: 'auto', speed: 400 })).toEqual({
      transpose: 11,
      capo: 0,
      simplify: false,
      speed: 200,
    });
    const data = new Map<string, unknown>();
    const storage = {
      get: async <T>(key: string, fallback: T) => (data.get(key) as T) ?? fallback,
      set: async (key: string, value: unknown) => void data.set(key, value),
    };
    const views = createSheetViews(storage);
    await views.set('a', { transpose: 3, spelling: 'flat' });
    await views.set('a', { simplify: true });
    expect(views.get('a')).toEqual({ transpose: 3, spelling: 'flat', simplify: true, speed: 100 });
    expect(views.get('b')).toEqual(DEFAULT_VIEW);
    await views.set('a', { spelling: 'auto' });
    const again = createSheetViews(storage);
    await again.load('a');
    expect(again.get('a')).toEqual({ transpose: 3, simplify: true, speed: 100 });
  });

  it('keeps an own note per song, trimmed and not too long', () => {
    expect(checkedView({ note: '  Capo 2  ' }).note).toBe('Capo 2');
    expect(checkedView({ note: '   ' })).not.toHaveProperty('note');
    expect(checkedView({ note: 'x'.repeat(2000) }).note).toHaveLength(1000);
  });
});
