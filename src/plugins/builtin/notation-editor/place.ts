import type { Cursor } from './tabEdit';

/** What is used here of alphaTab's bounds lookup: where it drew which beat (structural, so tests need no alphaTab). */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface BeatBounds {
  realBounds: Rect;
  onNotesX: number;
  beat: { index: number; voice: { index: number } };
}
interface BarBounds {
  /** From the top line of the tab to its lowest. */
  realBounds: Rect;
  beats: BeatBounds[];
}
export interface Drawn {
  staffSystems: { bars: { index: number; realBounds: Rect; bars: BarBounds[] }[] }[];
}

const barsOf = (drawn: Drawn) =>
  drawn.staffSystems.flatMap((s) => s.bars.flatMap(({ index, bars: [tab] }) => (tab ? [{ index, tab }] : [])));
const gapOf = (tab: BarBounds, strings: number) => tab.realBounds.h / Math.max(1, strings - 1);

/** Where the cursor goes on the sheet, in a voice of the tab (0 the first); undefined for a beat that is not drawn yet. `y` is the line of its string. */
export function placeOf(drawn: Drawn, { bar, beat, string }: Cursor, strings: number, voice = 0) {
  const tab = barsOf(drawn).find((b) => b.index === bar)?.tab;
  const there = tab?.beats.find((b) => b.beat.index === beat && b.beat.voice.index === voice);
  if (!tab || !there) {
    return undefined;
  }
  const { y, h } = tab.realBounds;
  const gap = gapOf(tab, strings);
  return { x: there.onNotesX, y: y + (strings - 1 - string) * gap, top: y, height: h, gap };
}

/** The bar, beat and string at a point of the sheet: the nearest ones of the row it is in, in this voice. */
export function cursorAt(drawn: Drawn, x: number, y: number, strings: number, voice = 0): Cursor | undefined {
  const middle = ({ tab }: { tab: BarBounds }) => tab.realBounds.y + tab.realBounds.h / 2;
  const bars = barsOf(drawn);
  const row = Math.min(...bars.map((b) => Math.abs(middle(b) - y)));
  const beats = bars
    .filter((b) => Math.abs(middle(b) - y) === row)
    .flatMap(({ index, tab }) =>
      tab.beats
        .filter((b) => b.beat.voice.index === voice)
        .map((b) => ({ bar: index, beat: b.beat.index, far: Math.abs(b.onNotesX - x), tab })),
    );
  const nearest = beats.sort((a, b) => a.far - b.far)[0];
  if (!nearest) {
    return undefined;
  }
  const line = Math.round((y - nearest.tab.realBounds.y) / gapOf(nearest.tab, strings));
  return { bar: nearest.bar, beat: nearest.beat, string: strings - 1 - Math.min(strings - 1, Math.max(0, line)) };
}
