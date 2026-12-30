import type { Lyric } from './types';

/**
 * The syllables of a part in order, each with a space behind it where its word ends. Karaoke files put that space before
 * the next word instead, or only begin a new line.
 */
export function syllablesOf(lyrics: readonly Readonly<Lyric>[]): Lyric[] {
  const sorted = lyrics.filter((l) => l.text.trim()).sort((a, b) => a.tick - b.tick);
  return sorted.map((lyric, i) => {
    const next = sorted[i + 1];
    const ends = !next || next.line || /\s$/.test(lyric.text) || /^\s/.test(next.text);
    return { ...lyric, text: lyric.text.trim() + (ends ? ' ' : '') };
  });
}
