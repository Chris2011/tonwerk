/**
 * Labels laid over alphaTab's drawing: the name of each line – the five lines of a notation staff, the strings of a
 * tab – at the start of every system, and on tab the note each fret number stands for. alphaTab can name tab strings
 * itself, but only in English ("B" where German says "H"), so both kinds come from here. Positions come from alphaTab's bounds lookup – its public
 * description of where it drew what – never from reading the drawing itself.
 */

/** alphaTab's stave profile names (see `DISPLAYS`), plus `Default`: alphaTab follows the file then. */
export type Profile = 'Tab' | 'Score' | 'ScoreTab' | 'Default';

/** The parts of alphaTab's model and bounds lookup used here (structural, so tests need no alphaTab). */
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface StaffLike {
  readonly isStringed: boolean;
  /** MIDI notes of the strings, top line first. */
  tuning: number[];
  showTablature: boolean;
  showStandardNotation: boolean;
}
interface NoteLike {
  readonly realValue: number;
  isDead: boolean;
}
export interface BarBoundsLike {
  realBounds: Rect;
  bar: { clef: number; staff: StaffLike };
  beats: { notes: { noteHeadBounds: Rect; note: NoteLike }[] | null }[];
}
export interface LookupLike {
  staffSystems: { bars: { bars: BarBoundsLike[] }[] }[];
}

export interface SheetLabel {
  kind: 'line' | 'note';
  x: number;
  y: number;
  /** Distance between two lines of the staff, to size line names (0 for note names). */
  gap: number;
  /** A letter (C … B) with an optional sharp. */
  letter: string;
  sharp: boolean;
}

/** The staves alphaTab draws for one staff, top to bottom, with the profile in use. */
export function staveKinds(profile: Profile, staff: StaffLike): ('score' | 'tab')[] {
  if (!staff.isStringed || profile === 'Score') {
    return ['score'];
  }
  const kinds = {
    Tab: [false, true],
    ScoreTab: [true, true],
    Default: [staff.showStandardNotation, staff.showTablature],
  }[profile];
  return (['score', 'tab'] as const).filter((_, i) => kinds[i]);
}

const LETTERS = 'CDEFGAB';
/** alphaTab's clefs (`model.Clef`): the line (0 = top) the clef names, and its letter. Neutral (drums) has none. */
const CLEF_LINES: Record<number, { line: number; letter: string }> = {
  1: { line: 2, letter: 'C' }, // C3: alto
  2: { line: 1, letter: 'C' }, // C4: tenor
  3: { line: 1, letter: 'F' }, // F4: bass
  4: { line: 3, letter: 'G' }, // G2: treble
};

/** The letters of the five lines of a notation staff, top to bottom; empty for a clef without pitches. */
export function lineLetters(clef: number): string[] {
  const ref = CLEF_LINES[clef];
  if (!ref) {
    return [];
  }
  return Array.from({ length: 5 }, (_, line) => LETTERS[(LETTERS.indexOf(ref.letter) + 2 * (ref.line - line) + 70) % 7]!);
}

const PITCHES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const pitchLabel = (midi: number) => {
  const name = PITCHES[((midi % 12) + 12) % 12]!;
  return { letter: name[0]!, sharp: name.length > 1 };
};

/** Groups a master bar's bar bounds by staff and names each stave; a staff whose count does not fit is left out. */
function staves(bars: readonly BarBoundsLike[], profile: Profile): { kind: 'score' | 'tab'; bounds: BarBoundsLike }[] {
  const byStaff = new Map<StaffLike, BarBoundsLike[]>();
  bars.forEach((bounds) => byStaff.set(bounds.bar.staff, [...(byStaff.get(bounds.bar.staff) ?? []), bounds]));
  return [...byStaff].flatMap(([staff, list]) => {
    const kinds = staveKinds(profile, staff);
    return kinds.length === list.length ? list.map((bounds, i) => ({ kind: kinds[i]!, bounds })) : [];
  });
}

/** The names of a stave's lines, top to bottom: from the clef on notation, from the tuning on tab. */
const lineNames = (kind: 'score' | 'tab', bounds: BarBoundsLike) =>
  kind === 'score' ? lineLetters(bounds.bar.clef).map((letter) => ({ letter, sharp: false })) : bounds.bar.staff.tuning.map(pitchLabel);

/** All labels for a rendered song: line names at the start of each system, note names on tab when asked. */
export function sheetLabels(lookup: LookupLike, profile: Profile, show: { lines: boolean; notes: boolean }): SheetLabel[] {
  return lookup.staffSystems.flatMap((system) =>
    system.bars.flatMap((masterBar, index) =>
      staves(masterBar.bars, profile).flatMap(({ kind, bounds }): SheetLabel[] => {
        const { x, y, h } = bounds.realBounds;
        const names = show.lines && index === 0 ? lineNames(kind, bounds) : [];
        const gap = h / Math.max(1, names.length - 1);
        const lines = names.map((name, i) => ({ kind: 'line' as const, x, y: y + i * gap, gap, ...name }));
        const notes =
          kind === 'tab' && show.notes
            ? bounds.beats.flatMap((beat) =>
                (beat.notes ?? [])
                  .filter(({ note }) => !note.isDead)
                  .map(({ note, noteHeadBounds: head }) => ({
                    kind: 'note' as const,
                    x: head.x + head.w,
                    y: head.y,
                    gap: 0,
                    ...pitchLabel(note.realValue),
                  })),
              )
            : [];
        return [...lines, ...notes];
      }),
    ),
  );
}
