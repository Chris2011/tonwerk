import { tabBeatTicks, PPQ, type ClipTab } from '@/plugin-api';

/** Editing a tab: every function gives a new tab (and cursor) and leaves the old one as it is; undefined: it does not go. */
export type Beat = ClipTab['measures'][number]['beats'][number];
export type TabNote = Beat['notes'][number];
export type Technique = NonNullable<TabNote['techniques']>[number];
export type Length = Pick<Beat, 'duration' | 'dots' | 'tuplet'>;

/** Where one writes. A beat after the last one of its bar is not there yet: a note put there makes it. */
export interface Cursor {
  bar: number;
  beat: number;
  /** 0 is the lowest. */
  string: number;
}
/** How long a bar of the tab is, in ticks. */
export type BarTicks = (bar: number) => number;

export const DURATIONS = [1, 2, 4, 8, 16, 32, 64] as const;
/** Triplets of eighths are 320 ticks, of others not whole: a tick of slack. */
const SLACK = 1;

export const beatAt = (tab: ClipTab, { bar, beat }: Cursor): Beat | undefined => tab.measures[bar]?.beats[beat];
export const noteAt = (tab: ClipTab, cursor: Cursor): TabNote | undefined =>
  beatAt(tab, cursor)?.notes.find((n) => n.string === cursor.string);
export const lengthOf = ({ duration, dots, tuplet }: Length): Length => ({ duration, dots, ...(tuplet && { tuplet }) });
function spliced<T>(list: readonly T[], at: number, out: number, ...items: T[]): T[] {
  return [...list.slice(0, at), ...items, ...list.slice(at + out)];
}
const written = (beats: readonly Beat[]) => beats.reduce((sum, beat) => sum + tabBeatTicks(beat, PPQ), 0);

/** The tab with its voices changed about: what edits `beats` then writes the second one. */
export const swapped = (tab: ClipTab): ClipTab => ({
  ...tab,
  measures: tab.measures.map(({ beats, second = [] }) => ({ beats: second, ...(beats.length && { second: beats }) })),
});
/** The cursor in the other voice, at the same time. */
export function across(tab: ClipTab, { bar, beat, string }: Cursor): Cursor {
  const { beats, second = [] } = tab.measures[bar]!;
  const tick = written(beats.slice(0, beat)) + SLACK;
  const at = second.findIndex((_, i) => written(second.slice(0, i + 1)) > tick);
  return { bar, beat: at < 0 ? second.length : at, string };
}

function withBeats(tab: ClipTab, bar: number, beats: Beat[]): ClipTab {
  return { ...tab, measures: tab.measures.map((measure, i) => (i === bar ? { ...measure, beats } : measure)) };
}
const withBeat = (tab: ClipTab, { bar, beat }: Cursor, next: Beat) => {
  const beats = [...tab.measures[bar]!.beats];
  beats[beat] = next;
  return withBeats(tab, bar, beats);
};

/** A length for a new beat of a bar: the one wished for, or the longest there is room for. */
export function fitting(tab: ClipTab, bar: number, wished: Length, ticks: BarTicks): Length | undefined {
  const room = ticks(bar) - written(tab.measures[bar]?.beats ?? []) + SLACK;
  const fits = (length: Length) => tabBeatTicks({ ...length, rest: true, notes: [] }, PPQ) <= room;
  return fits(wished) ? wished : DURATIONS.map((duration) => ({ duration, dots: 0 })).find(fits);
}

/** The beat under the cursor to change – a new one, a rest, where there is none yet. */
function open(tab: ClipTab, cursor: Cursor, wished: Length, ticks: BarTicks): Beat | undefined {
  const there = beatAt(tab, cursor);
  const length = there ?? fitting(tab, cursor.bar, wished, ticks);
  return there ?? (length && { ...lengthOf(length), rest: true, notes: [] });
}

/** A fret on the string of the cursor; what was there on that string goes. */
export function putFret(tab: ClipTab, cursor: Cursor, fret: number, wished: Length, ticks: BarTicks): ClipTab | undefined {
  const beat = open(tab, cursor, wished, ticks);
  const others = beat?.notes.filter((n) => n.string !== cursor.string) ?? [];
  const notes = [...others, { string: cursor.string, fret }].sort((a, b) => a.string - b.string);
  return beat && withBeat(tab, cursor, { ...beat, rest: false, notes });
}

/** Silence as long as the beat was, or as wished. */
export function putRest(tab: ClipTab, cursor: Cursor, wished: Length, ticks: BarTicks): ClipTab | undefined {
  const beat = open(tab, cursor, wished, ticks);
  return beat && withBeat(tab, cursor, { ...beat, rest: true, notes: [] });
}

/** The notes of the beat before go on sounding. Asked again, the beat is a rest. */
export function hold(tab: ClipTab, cursor: Cursor, wished: Length, ticks: BarTicks): ClipTab | undefined {
  const before = tab.measures.slice(0, cursor.bar + 1).flatMap(({ beats }, i) => (i === cursor.bar ? beats.slice(0, cursor.beat) : beats));
  const beat = open(tab, cursor, wished, ticks);
  if (beat?.notes.some((n) => n.techniques?.some((x) => x.type === 'tie'))) {
    return withBeat(tab, cursor, { ...beat, rest: true, notes: [] });
  }
  const notes = before.at(-1)?.notes.map(({ string, fret }) => ({ string, fret, techniques: [{ type: 'tie' as const }] }));
  return beat && notes?.length ? withBeat(tab, cursor, { ...beat, rest: false, notes }) : undefined;
}

/** Takes the note on the string away; without one there, the whole beat. */
export function remove(tab: ClipTab, cursor: Cursor): ClipTab | undefined {
  const beat = beatAt(tab, cursor);
  if (!beat) {
    return undefined;
  }
  const notes = beat.notes.filter((n) => n.string !== cursor.string);
  if (notes.length === beat.notes.length) {
    return withBeats(
      tab,
      cursor.bar,
      tab.measures[cursor.bar]!.beats.filter((_, i) => i !== cursor.beat),
    );
  }
  return withBeat(tab, cursor, { ...beat, rest: !notes.length, notes });
}

/** Another length for the beat – as long as the bar has room for it. */
export function setLength(tab: ClipTab, cursor: Cursor, length: Length, ticks: BarTicks): ClipTab | undefined {
  const { tuplet: _tuplet, ...beat } = beatAt(tab, cursor) ?? { rest: true, notes: [] };
  const next = withBeat(tab, cursor, { ...beat, ...lengthOf(length) });
  return beatAt(tab, cursor) && written(next.measures[cursor.bar]!.beats) <= ticks(cursor.bar) + SLACK ? next : undefined;
}

/** A beat of silence before the cursor. */
export function insertBeat(tab: ClipTab, { bar, beat }: Cursor, wished: Length, ticks: BarTicks): ClipTab | undefined {
  const length = fitting(tab, bar, wished, ticks);
  return length && withBeats(tab, bar, spliced(tab.measures[bar]!.beats, beat, 0, { ...lengthOf(length), rest: true, notes: [] }));
}

/** How a note is played, on or off. */
export function toggle(tab: ClipTab, cursor: Cursor, technique: Technique): ClipTab | undefined {
  const [beat, note] = [beatAt(tab, cursor), noteAt(tab, cursor)];
  if (!beat || !note) {
    return undefined;
  }
  const others = (note.techniques ?? []).filter((x) => x.type !== technique.type);
  const techniques = others.length === (note.techniques?.length ?? 0) ? [...others, technique] : others;
  const { techniques: _before, ...bare } = note;
  const next = { ...bare, ...(techniques.length && { techniques }) };
  return withBeat(tab, cursor, { ...beat, notes: beat.notes.map((n) => (n === note ? next : n)) });
}

/** Bars put in before the bar `at`, in place of `out` ones there. */
export const insertBars = (tab: ClipTab, at: number, bars: ClipTab['measures'], out = 0): ClipTab => ({
  ...tab,
  measures: spliced(tab.measures, at, out, ...bars),
});
/** One bar stays, an empty one. */
export function removeBars(tab: ClipTab, bar: number, count = 1): ClipTab {
  const measures = spliced(tab.measures, bar, count);
  return { ...tab, measures: measures.length ? measures : [{ beats: [] }] };
}

/** The cursor a beat on. Past the last beat it stands where the next would be, then in the next bar – a new one at the end. */
export function forward(tab: ClipTab, cursor: Cursor, ticks: BarTicks): { tab: ClipTab; cursor: Cursor } {
  const { bar, beat } = cursor;
  const { length } = tab.measures[bar]!.beats;
  if (beat + 1 < length || (beat < length && fitting(tab, bar, { duration: 64, dots: 0 }, ticks))) {
    return { tab, cursor: { ...cursor, beat: beat + 1 } };
  }
  const last = bar === tab.measures.length - 1;
  // an empty bar at the end is enough
  return last && beat >= length
    ? { tab, cursor }
    : { tab: last ? insertBars(tab, bar + 1, [{ beats: [] }]) : tab, cursor: { ...cursor, bar: bar + 1, beat: 0 } };
}

export function back(tab: ClipTab, cursor: Cursor): Cursor {
  const { bar, beat } = cursor;
  if (beat > 0) {
    return { ...cursor, beat: beat - 1 };
  }
  return bar > 0 ? { ...cursor, bar: bar - 1, beat: Math.max(0, tab.measures[bar - 1]!.beats.length - 1) } : cursor;
}

/** A cursor that is there: after an undo the beat it stood on may be gone. */
export function within(tab: ClipTab, { bar, beat, string }: Cursor): Cursor {
  const at = Math.min(bar, tab.measures.length - 1);
  return { bar: at, beat: at < bar ? 0 : Math.min(beat, tab.measures[at]!.beats.length), string: Math.min(string, tab.tuning.length - 1) };
}
