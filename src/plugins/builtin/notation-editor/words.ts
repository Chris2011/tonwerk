import type { Lyric } from '@/plugin-api';
import { drawn, type Notes } from './staffEdit';

/**
 * The words under the notes as one text: a word a note, a hyphen where it goes on with the next (Hal-le-lu-ja), "_" for a
 * note that holds the syllable before it or has none, "~" between words that share a note. A syllable is kept at the
 * time of its note, so it stays when the note is made higher or longer. An empty line begins the next verse, on the first
 * note again.
 */
export type Words = readonly Readonly<Lyric>[];

/** A hyphen that is part of a word, as it is shown. */
const HYPHEN = '\u2011';

/** Where notes begin: where that is drawn, when it is played, and until when they sound. */
function placesOf(notes: Notes) {
  const { startOf, endOf } = drawn(notes);
  const places = new Map<number, { start: number; tick: number; end: number }>();
  for (const n of notes) {
    const [start, known] = [startOf(n), places.get(startOf(n))];
    places.set(start, { start, tick: Math.min(known?.tick ?? n.tick, n.tick), end: Math.max(known?.end ?? 0, endOf(n)) });
  }
  return [...places.values()].sort((a, b) => a.start - b.start);
}
/** How many notes can have a word. */
export const countPlaces = (notes: Notes) => placesOf(notes).length;

/** Where a syllable is drawn. */
function startsOf(notes: Notes): (word: Readonly<Lyric>) => number {
  const { startOf } = drawn(notes);
  const starts = new Map(notes.map((n) => [n.tick, startOf(n)]));
  return ({ tick }) => starts.get(tick) ?? tick;
}

export function wordsToText(notes: Notes, words: Words): string {
  const verses = [...new Set(words.map((w) => w.verse ?? 1))].sort((a, b) => a - b);
  return verses
    .map((v) =>
      verseToText(
        notes,
        words.filter((w) => (w.verse ?? 1) === v),
      ),
    )
    .join('\n\n');
}
function verseToText(notes: Notes, words: Words): string {
  const startOf = startsOf(notes);
  const places = placesOf(notes);
  const under = places.map(({ start, end }, i) =>
    words.filter((w) => startOf(w) >= start && startOf(w) < Math.min(end, places[i + 1]?.start ?? Infinity)),
  );
  const last = under.map((own) => own.length > 0).lastIndexOf(true);
  let text = '';
  for (const own of under.slice(0, last + 1)) {
    const said = own.map((w) => w.text).join('');
    const word = said
      .trim()
      .replace(/-/g, HYPHEN)
      .replace(/[\s_]+/g, '~');
    const between = !text ? '' : own[0]?.line && /[^_ ]/.test(text) ? '\n' : word && text.endsWith('-') ? '' : ' ';
    text += between + (word ? word + (/\s$/.test(said) ? '' : '-') : '_');
  }
  // the last word ends with the text
  return text.replace(/-$/, '');
}

/** A text as syllables on the notes, one after the other; `left` are those no note is there for. */
export function textToWords(notes: Notes, text: string): { words: Lyric[]; left: string[] } {
  const places = placesOf(notes);
  const words: Lyric[] = [];
  const left: string[] = [];
  let at = 0;
  let verse = 1;
  for (const row of text.split('\n')) {
    if (!row.trim() && at) {
      at = 0;
      verse++;
    }
    let line = true;
    for (const [token] of row.matchAll(/[_*]|[^\s_*-]+-?/g)) {
      const place = places[at++];
      if (token === '_' || token === '*') {
        continue;
      }
      if (!place) {
        left.push(token);
        continue;
      }
      const syllable = token.replace(/-$/, '').replaceAll('~', ' ').replaceAll(HYPHEN, '-');
      words.push({
        tick: place.tick,
        text: syllable + (token.endsWith('-') ? '' : ' '),
        ...(line && { line }),
        ...(verse > 1 && { verse }),
      });
      line = false;
    }
  }
  return { words, left };
}

/** The words after the notes were changed: with their notes, where those are played at another time now. */
export function keepWords(words: Words, before: Notes, after: Notes): Words {
  const startOf = startsOf(before);
  const now = new Map(placesOf(after).map(({ start, tick }) => [start, tick]));
  const kept = words.map((w) => ({ ...w, tick: now.get(startOf(w)) ?? w.tick }));
  return kept.some((w, i) => w.tick !== words[i]!.tick) ? kept : words;
}
/** The bar from `from` to `to` was put in once more: what followed moves on, the new one is free for other words. */
export function wordsAfterRepeat(words: Words, notes: Notes, from: number, to: number): Words {
  const startOf = startsOf(notes);
  return words.map((w) => (startOf(w) >= to ? { ...w, tick: w.tick + to - from } : w));
}
/** That bar was taken out, and its words with it. */
export function wordsAfterRemoval(words: Words, notes: Notes, from: number, to: number): Words {
  const startOf = startsOf(notes);
  return words
    .filter((w) => startOf(w) < from || startOf(w) >= to)
    .map((w) => (startOf(w) >= to ? { ...w, tick: w.tick - (to - from) } : w));
}
