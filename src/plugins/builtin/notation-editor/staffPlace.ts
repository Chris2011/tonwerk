import type { Rect } from './place';

/** Where alphaTab drew the notes of a staff (structural, so tests need no alphaTab). */
interface NoteBounds {
  noteHeadBounds: Rect;
  note: { realValue: number };
}
interface BeatBounds {
  onNotesX: number;
  beat: { absolutePlaybackStart: number; playbackDuration: number };
  notes: NoteBounds[] | null;
}
export interface DrawnStaff {
  staffSystems: { bars: { bars: { realBounds: Rect; beats: BeatBounds[]; bar: { clef: number; clefOttava: number } }[] }[] }[];
}

/** Lines of a staff: four gaps. */
const GAPS = 4;
/** alphaTab's numbers: the bass clef, and "8 below". */
const F4 = 3;
const OTTAVA_BELOW = 3;
/** The top line as a step of the scale (seven an octave, C-1 is 0): F5 in the treble clef, A3 in the bass clef. */
const TOP = { treble: 45, bass: 33 };

type Bar = DrawnStaff['staffSystems'][number]['bars'][number]['bars'][number];
/** The bars of a staff: 0 the upper one, 1 the one below it. */
const barsOf = (drawn: DrawnStaff, staff: number): Bar[] =>
  drawn.staffSystems.flatMap((s) => s.bars.flatMap((b) => b.bars.slice(staff, staff + 1)));
const middle = ({ realBounds: { y, h } }: Bar) => y + h / 2;

/** The beats of a bar with the stretch of paper each has: to the next beat, or to the bar line. */
const beatsOf = (bar: Bar) =>
  bar.beats.map((b, i) => ({
    x: b.onNotesX,
    until: bar.beats[i + 1]?.onNotesX ?? bar.realBounds.x + bar.realBounds.w,
    start: b.beat.absolutePlaybackStart,
    ticks: b.beat.playbackDuration,
    notes: b.notes ?? [],
  }));

/** Where a tick is on the sheet – inside a rest or a held note as far along as it is in time – and `pitch`, if drawn there. */
export function spotOf(drawn: DrawnStaff, tick: number, pitch?: number, staff = 0) {
  for (const bar of barsOf(drawn, staff)) {
    const beat = beatsOf(bar).find((b) => tick >= b.start && tick < b.start + b.ticks);
    if (beat) {
      const { y, h } = bar.realBounds;
      const head = beat.start === tick ? beat.notes.find((n) => n.note.realValue === pitch)?.noteHeadBounds : undefined;
      const x = beat.x + ((tick - beat.start) / beat.ticks) * (beat.until - beat.x);
      return { x, top: y, height: h, ...(head && { y: head.y + head.h / 2 }) };
    }
  }
  return undefined;
}

export interface Tapped {
  staff: number;
  tick: number;
  /** The line or gap that was meant, as a step of the scale. */
  step: number;
  /** The note that is drawn there. */
  pitch?: number;
}
/**
 * What a tap means: the nearest beat of the row, in silence – for drums everywhere (`between`) – the nearest place `ticks`
 * apart, and the line or gap.
 */
export function tapAt(drawn: DrawnStaff, x: number, y: number, ticks: number, between = false): Tapped | undefined {
  const bars = [0, 1].flatMap((staff) => barsOf(drawn, staff).map((bar) => ({ bar, staff })));
  const row = Math.min(...bars.map(({ bar }) => Math.abs(middle(bar) - y)));
  const places = bars
    .filter(({ bar }) => Math.abs(middle(bar) - y) === row)
    .flatMap(({ bar, staff }) =>
      beatsOf(bar).flatMap((beat) =>
        Array.from({ length: beat.notes.length && !between ? 1 : Math.ceil(beat.ticks / ticks) }, (_, i) => ({
          bar,
          staff,
          tick: beat.start + i * ticks,
          far: Math.abs(beat.x + ((i * ticks) / beat.ticks) * (beat.until - beat.x) - x),
          notes: i ? [] : beat.notes,
        })),
      ),
    );
  const nearest = places.sort((a, b) => a.far - b.far)[0];
  if (!nearest) {
    return undefined;
  }
  const { bar, staff, tick, notes } = nearest;
  const half = bar.realBounds.h / GAPS / 2;
  const top = (bar.bar.clef === F4 ? TOP.bass : TOP.treble) - (bar.bar.clefOttava === OTTAVA_BELOW ? 7 : 0);
  const hit = notes.find((n) => Math.abs(n.noteHeadBounds.y + n.noteHeadBounds.h / 2 - y) < half);
  return { staff, tick, step: top - Math.round((y - bar.realBounds.y) / half), ...(hit && { pitch: hit.note.realValue }) };
}

/** Lines and gaps below the top line of a staff without a pitch. */
export const lineOf = (step: number) => TOP.treble - step;

/** Semitones of the plain letters C … B above C. */
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
/** The MIDI note on a step of the scale, with the ♯ or ♭ the key gives its letter (`accidentals`: C … B). */
export const pitchOf = (step: number, accidentals: readonly number[]) =>
  Math.min(127, Math.max(0, Math.floor(step / 7) * 12 + NATURAL[step % 7]! + accidentals[step % 7]!));
/** The note of a letter (C = 0 … B = 6) nearest to `near`. */
export function letterNear(letter: number, near: number, accidentals: readonly number[]): number {
  const octaves = Array.from({ length: 10 }, (_, octave) => pitchOf(octave * 7 + letter, accidentals));
  return octaves.sort((a, b) => Math.abs(a - near) - Math.abs(b - near))[0]!;
}
