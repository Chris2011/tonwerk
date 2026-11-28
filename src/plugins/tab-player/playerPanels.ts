import { shallowReactive, type Component } from 'vue';
import type { Disposable } from '@/plugin-api';

/** A note sounding now on a stringed instrument: `string` 0 is the top line of the tab (the highest string). */
export interface SoundingNote {
  string: number;
  fret: number;
}

/** What the player hands its panels: the shown stringed track's tuning (top line first), its fret range, its notes now. */
export interface NowPlaying {
  tuning: readonly number[];
  /** The highest fret the track uses, at least 12. */
  frets: number;
  notes: readonly SoundingNote[];
}

/** A panel under the sheet (the fretboard …). Its component gets `props` and the prop `now: NowPlaying`. */
export interface PlayerPanel {
  id: string;
  order: number;
  component: Component;
  props?: Record<string, unknown>;
}

/** The tab player for other plugins: `ctx.services.get('tabPlayer')` (list `tab-player` in `dependsOn`). */
export interface TabPlayerService {
  /** Adds a panel under the sheet; it goes away with the plugin that brought it. */
  registerPanel(panel: PlayerPanel): Disposable;
}

declare module '@/plugin-api' {
  interface ServiceMap {
    tabPlayer: TabPlayerService;
  }
}

export function createPanels() {
  const panels = shallowReactive<PlayerPanel[]>([]);
  return {
    panels,
    registerPanel(panel: PlayerPanel): Disposable {
      panels.push(panel);
      panels.sort((a, b) => a.order - b.order);
      return { dispose: () => void (panels.includes(panel) && panels.splice(panels.indexOf(panel), 1)) };
    },
  };
}

/** The parts of alphaTab's model read here (structural, so tests need no alphaTab). */
interface StaffLike {
  tuning: number[];
  bars: { voices: { beats: BeatLike[] }[] }[];
}
interface BeatLike {
  voice: { bar: { staff: unknown } };
  notes: { string: number; fret: number; isDead: boolean }[];
}

/** The notes of `staff` among alphaTab's active beats; alphaTab counts strings from the lowest (1). */
export function soundingNotes(beats: readonly BeatLike[], staff: StaffLike): SoundingNote[] {
  return beats
    .filter((beat) => beat.voice.bar.staff === staff)
    .flatMap((beat) =>
      beat.notes.filter((note) => !note.isDead).map((note) => ({ string: staff.tuning.length - note.string, fret: note.fret })),
    );
}

/** The highest fret a staff uses, at least 12 – the fretboard shows that far. */
export function fretRange(staff: StaffLike): number {
  const frets = staff.bars.flatMap((bar) =>
    bar.voices.flatMap((voice) => voice.beats.flatMap((beat) => beat.notes.map((note) => note.fret))),
  );
  return Math.max(12, ...frets);
}
