import type { Part, Timeline } from '@/plugin-api';
import { PPQ } from '@/plugin-api';
import { isEnglish, stanzas, syllables, type Stanza, type Syllable } from './syllables';

export const MOODS = ['calm', 'lively'] as const;
export type Mood = (typeof MOODS)[number];

/** A line of words and the bars it is sung in. */
export interface PlacedLine {
  sung: Syllable[];
  startBar: number;
  bars: number;
}
/** Words that belong together, and the part of the song they are sung in. */
export interface Place {
  kind: string;
  name?: string;
  startBar: number;
  endBar: number;
  lines: PlacedLine[];
}

const CHORUS = 'chorus';
/** "Chorus 2" and "Refrain" are the same kind of part. */
export function kindOf(name = ''): string {
  return /chorus|refrain|hook/i.test(name)
    ? CHORUS
    : /^(verse?|strophe)\b/i.test(name.trim())
      ? 'verse'
      : name.toLowerCase().replace(/[\s\d.]+$/, '');
}
const INSTRUMENTAL = /intro|outro|solo|interlude|instrumental|vorspiel|zwischenspiel|nachspiel/i;

/** A longer line is sung as two. */
const LONGEST = 16;
function shortLines(line: string, english: boolean): Syllable[][] {
  const all = syllables(line, english);
  if (all.length <= LONGEST) {
    return all.length ? [all] : [];
  }
  const words = line.split(/\s+/);
  const counts = words.map((_, i) => syllables(words.slice(0, i + 1).join(' '), english).length);
  const half = counts.findIndex((n) => n >= all.length / 2) + 1;
  return half >= words.length ? [all] : [words.slice(0, half), words.slice(half)].flatMap((w) => shortLines(w.join(' '), english));
}

/** Syllables a quarter note has room for. */
const ROOM: Record<Mood, number> = { calm: 1.3, lively: 2 };

/**
 * Where each line of the words is sung. In a song with parts verses and choruses go to those of their name, or one after
 * the other to the parts that are sung, and a chorus that comes back brings its words; without parts they follow each
 * other from the start. `left`: lines there is no room for.
 */
export function placeWords(words: string, parts: readonly Part[], timeline: Timeline, mood: Mood): { places: Place[]; left: string[] } {
  const english = isEnglish(words);
  const given = stanzas(words);
  /** Bars a line needs: 1, 2 or 4, the same for all of a stanza. */
  const need = (lines: readonly Syllable[][], bar: number): number => {
    const quarters = (timeline.barStart(bar + 1) - timeline.barStart(bar)) / PPQ;
    const most = Math.max(...lines.map((l) => l.length)) + 1;
    return [1, 2].find((bars) => bars * quarters * ROOM[mood] >= most) ?? 4;
  };
  if (!parts.length) {
    let at = 0;
    const places = given.flatMap(({ name, lines }): Place[] => {
      const all = lines.flatMap((line) => shortLines(line, english));
      if (!all.length) {
        return [];
      }
      const bars = need(all, at);
      const startBar = at;
      at += bars * all.length;
      const placed = all.map((sung, i) => ({ sung, startBar: startBar + i * bars, bars }));
      return [{ kind: kindOf(name), ...(name && { name }), startBar, endBar: at, lines: placed }];
    });
    return { places, left: [] };
  }

  const singable = parts.filter((p) => !INSTRUMENTAL.test(p.name ?? ''));
  const chosen = (all: readonly Stanza[]) => {
    const used = new Set<Stanza>();
    const sung = new Map<string, Stanza>();
    const found = (singable.length ? singable : parts).flatMap((part) => {
      const kind = kindOf(part.name);
      const named = all.filter((s) => s.lines.length && s.name && kindOf(s.name) === kind);
      const own = named.length ? named : all.filter((s) => s.lines.length && !s.name);
      const before = sung.get(kind);
      const stanza = (kind === CHORUS && before) || own.find((s) => !used.has(s)) || before;
      if (!stanza) {
        return [];
      }
      used.add(stanza);
      sung.set(kind, stanza);
      return [{ part, kind, stanza }];
    });
    return { found, unused: all.filter((s) => !used.has(s)) };
  };
  let { found, unused } = chosen(given);
  if (!found.length) {
    // names the song does not know: one after the other
    ({ found, unused } = chosen(given.map(({ lines }) => ({ lines }))));
  }
  const left = unused.flatMap((s) => s.lines);
  const places = found.flatMap(({ part, kind, stanza }): Place[] => {
    const [startBar, endBar] = part.bars;
    const lines = stanza.lines.flatMap((line) => shortLines(line, english));
    const fitting = lines.slice(0, endBar - startBar);
    if (!fitting.length) {
      return [];
    }
    left.push(
      ...lines.slice(fitting.length).map((l) =>
        l
          .map((s) => s.text + (s.more ? '' : ' '))
          .join('')
          .trim(),
      ),
    );
    const needed = need(fitting, startBar);
    const room = (endBar - startBar) / fitting.length;
    // a line begins where a phrase does: every bar, every second, fourth or eighth one
    const each = Math.min(needed * 2, 2 ** Math.floor(Math.log2(room)));
    const placed = fitting.map((sung, i) => ({ sung, startBar: startBar + i * each, bars: Math.min(needed, each) }));
    return [{ kind, name: part.name, startBar, endBar, lines: placed }];
  });
  return { places, left: [...new Set(left)] };
}
