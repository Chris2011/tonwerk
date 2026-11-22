/**
 * Where the strings of an instrument end on its headstock. Like on the real thing, the strings on the
 * left half of the nut go to the left pegs, the others to the right, and the outer strings take the pegs
 * nearest the nut, so no string crosses another.
 */
export type HeadstockShape = 'guitar' | 'scroll' | 'banjo';

/** Instrument → drawing style of the headstock. */
export const SHAPES: Record<string, HeadstockShape> = {
  violin: 'scroll',
  viola: 'scroll',
  cello: 'scroll',
  'banjo-4': 'banjo',
  'banjo-5': 'banjo',
};

export interface Peg {
  /** Index into the tuning's strings. */
  string: number;
  side: 'left' | 'right';
  /** Row from the top of the headstock, 0 = farthest from the nut. */
  row: number;
}

export function headstockLayout(stringCount: number): { pegs: Peg[]; rows: number } {
  const leftCount = Math.ceil(stringCount / 2);
  const rows = Math.max(leftCount, stringCount - leftCount);
  const pegs: Peg[] = [];
  for (let i = 0; i < stringCount; i++) {
    const left = i < leftCount;
    // Left half: string 0 is outermost → bottom row. Right half: the last string is outermost → bottom row.
    const fromNut = left ? i : stringCount - 1 - i;
    pegs.push({ string: i, side: left ? 'left' : 'right', row: rows - 1 - fromNut });
  }
  return { pegs, rows };
}
