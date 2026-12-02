import { describe, expect, it } from 'vitest';
import { romanAt, segmentPath } from '@/plugins/builtin/keys/circle';

describe('circle of fifths', () => {
  it('marks the chords of a key next to it, with their degrees', () => {
    // G major sits at 1: F C G outside, Dm Am Em inside
    const outer = Array.from({ length: 12 }, (_, i) => romanAt(i, 'outer', 1, 'major'));
    const inner = Array.from({ length: 12 }, (_, i) => romanAt(i, 'inner', 1, 'major'));
    expect(outer.slice(0, 3)).toEqual(['IV', 'I', 'V']);
    expect(inner.slice(0, 3)).toEqual(['ii', 'vi', 'iii']);
    expect(outer.filter(Boolean)).toHaveLength(3);
    // A minor (with C at 0): F C G are VI III VII, around the top
    expect(romanAt(11, 'outer', 0, 'minor')).toBe('VI');
    expect(romanAt(0, 'inner', 0, 'minor')).toBe('i');
    expect(romanAt(6, 'inner', 0, 'minor')).toBeUndefined();
  });

  it('draws twelve segments round the centre', () => {
    expect(segmentPath(0, 'outer')).toMatch(/^M \S+ \S+ A 196 196 0 0 1 .* Z$/);
    expect(segmentPath(3, 'inner')).toContain('A 72 72');
  });
});
