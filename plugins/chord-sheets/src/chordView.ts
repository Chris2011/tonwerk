import { shallowReactive } from 'vue';
import type { PluginStorage, ServiceMap } from '@/plugin-api';

type Theory = Pick<ServiceMap['theory'], 'parseChord' | 'transposeChord' | 'simplifyChord' | 'triadOf'>;
export type Spelling = 'sharp' | 'flat';

/** How one song's sheet is shown; kept per song. */
export interface SheetView {
  /** Semitones up (+) or down (−) from the song as written, -11 … 11. */
  transpose: number;
  /** The fret the capo sits on; missing = the song's own capo. */
  capo?: number;
  /** ♯ or ♭ for black keys; missing = as written. */
  spelling?: Spelling;
  /** Chords as their plain triads ("Am7" → "Am"). */
  simplify: boolean;
  /** Autoscroll speed in percent of the estimate, 50 … 200. */
  speed: number;
  /** The player's own note on the song ("Capo 2, count in four bars"); missing = none. */
  note?: string;
}
/** A change to a view; `spelling: 'auto'` goes back to the spelling as written. */
export type ViewChange = Partial<Omit<SheetView, 'spelling'>> & { spelling?: Spelling | 'auto' };
export const DEFAULT_VIEW: SheetView = { transpose: 0, simplify: false, speed: 100 };
export const SPEEDS = { min: 50, max: 200, step: 10 } as const;
export const MAX_NOTE = 1000;
/** Bars a line with chords usually takes, and the tempo when the song names none. */
const BARS_PER_LINE = 2;
const DEFAULT_BPM = 100;

/**
 * How long the song lasts, estimated for autoscroll: every line with chords two bars of four beats at its tempo. Lines
 * without chords (lyrics only, tabs) count half.
 */
export function songSeconds(lines: readonly { chords: readonly unknown[]; type: string }[], bpm = DEFAULT_BPM): number {
  const counted = lines.reduce((sum, l) => sum + (l.chords.length ? 1 : l.type === 'lyrics' || l.type === 'tab' ? 0.5 : 0), 0);
  return (Math.max(1, counted) * BARS_PER_LINE * 4 * 60) / bpm;
}
export const MAX_CAPO = 11;
/** The capos the suggestion looks at: higher ones make the strings too short to be easy. */
const SUGGESTED_CAPOS = 8;

/** Semitones between the chords as written and the shapes to play: the song's sound stays, the capo takes the rest. */
export const shapeShift = (view: SheetView, songCapo = 0) => view.transpose + songCapo - (view.capo ?? songCapo);

/** Major keys written with flats (F, B♭, E♭, A♭, D♭), as pitch classes. */
const FLAT_KEYS = [5, 10, 3, 8, 1];
/** ♯ or ♭ for a key, as its key signature has it; a minor key goes with its relative major (Dm like F). */
export const keySpelling = (tonic: number, minor: boolean): Spelling =>
  FLAT_KEYS.includes((tonic + (minor ? 3 : 0)) % 12) ? 'flat' : 'sharp';

/**
 * A written chord as it is shown: moved by `shift`, simplified when asked. Black keys as the view says, else as
 * `auto` (the spelling of the key the chords are moved to).
 */
export function shownChord(chord: string, shift: number, view: SheetView, theory: Theory, auto?: Spelling): string {
  const spelling = view.spelling ?? (shift ? auto : undefined);
  const moved = shift || spelling ? theory.transposeChord(chord, shift, spelling) : chord;
  return view.simplify ? theory.simplifyChord(moved) : moved;
}

/** Open guitar shapes everyone learns first, by triad and root (pitch class). */
const OPEN: Record<string, readonly number[]> = { major: [0, 2, 4, 7, 9], minor: [2, 4, 9], sus2: [2, 9], sus4: [2, 4, 9] };

/** Whether a chord is played as an open shape (C, D, E, G, A, Am, Dm, Em, Dsus4 … – with sevenths and the like). */
function isOpen(chord: string, theory: Theory): boolean {
  const symbol = theory.parseChord(chord);
  return !!symbol && (OPEN[theory.triadOf(symbol.suffix)]?.includes(symbol.root) ?? false);
}

/**
 * The capo (0 … 7) with the easiest shapes for the song's sound: the fewest chords that are no open shape; the lower
 * capo wins a tie. `chords` are the chords as written, `view` keeps its transposition.
 */
export function easiestCapo(chords: readonly string[], view: SheetView, songCapo: number, theory: Theory): number {
  const distinct = [...new Set(chords)];
  let best = { capo: 0, hard: Infinity };
  for (let capo = 0; capo < SUGGESTED_CAPOS; capo++) {
    const shift = shapeShift({ ...view, capo }, songCapo);
    const hard = distinct.filter((c) => !isOpen(theory.transposeChord(c, shift), theory)).length;
    if (hard < best.hard) {
      best = { capo, hard };
    }
  }
  return best.capo;
}

/** Keeps a view in range: transpose -11 … 11, capo 0 … 11, speed 50 … 200, a note of at most 1000 characters. */
export function checkedView(view: ViewChange): SheetView {
  const transpose = Math.max(-11, Math.min(11, Math.round(view.transpose ?? 0)));
  const capo = view.capo === undefined ? undefined : Math.max(0, Math.min(MAX_CAPO, Math.round(view.capo)));
  const spelling = view.spelling === 'sharp' || view.spelling === 'flat' ? view.spelling : undefined;
  const speed = Math.max(SPEEDS.min, Math.min(SPEEDS.max, Math.round(view.speed ?? DEFAULT_VIEW.speed)));
  const note = typeof view.note === 'string' ? view.note.trim().slice(0, MAX_NOTE) : '';
  return {
    transpose,
    simplify: !!view.simplify,
    speed,
    ...(capo === undefined ? {} : { capo }),
    ...(spelling ? { spelling } : {}),
    ...(note ? { note } : {}),
  };
}

/** Each song's view, kept in the plugin's storage under `view:<song id>`; read once per song. */
export function createSheetViews(storage: Pick<PluginStorage, 'get' | 'set'>) {
  const views = shallowReactive(new Map<string, SheetView>());
  async function load(song: string): Promise<void> {
    if (!views.has(song)) {
      views.set(song, checkedView(await storage.get<ViewChange>(`view:${song}`, DEFAULT_VIEW)));
    }
  }
  return {
    get: (song: string): SheetView => views.get(song) ?? DEFAULT_VIEW,
    load,
    async set(song: string, change: ViewChange): Promise<SheetView> {
      await load(song);
      const view = checkedView({ ...views.get(song), ...change });
      views.set(song, view);
      await storage.set(`view:${song}`, view);
      return view;
    },
  };
}
export type SheetViews = ReturnType<typeof createSheetViews>;
