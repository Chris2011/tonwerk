import type { ServiceMap } from '@/plugin-api';

type Voicing = ReturnType<ServiceMap['theory']['voicings']>[number];

/** Frets a diagram shows. */
export const DIAGRAM_FRETS = 4;

/** What a chord diagram draws, string by string in the order seen from the player (mirrored for left-handed). */
export interface Diagram {
  /** Per string, left to right: `x` not played, `o` open, or the fret row (1 … 4) of its dot. */
  strings: ('x' | 'o' | number)[];
  /** A barre: the row and the first and last string it covers (left to right). */
  barre?: { row: number; from: number; to: number };
  /** The fret the first row stands for; 1 = at the nut. */
  baseFret: number;
}

/**
 * A voicing as a diagram: strings low to high from left to right (high to low for left-handed players, as they see
 * their neck), dots in rows counted from `baseFret`, and a barre where one finger holds the lowest fret over several
 * strings with no open string under it.
 */
export function diagramOf({ frets, baseFret }: Voicing, leftHanded = false): Diagram {
  const ordered = leftHanded ? [...frets].reverse() : frets;
  const strings = ordered.map((fret) => (fret === null ? 'x' : fret === 0 ? 'o' : fret - baseFret + 1));
  const rows = strings.filter((s): s is number => typeof s === 'number');
  const lowest = Math.min(...rows);
  const held = strings.flatMap((s, i) => (s === lowest ? [i] : []));
  const from = held[0]!;
  const to = held.at(-1)!;
  const barre = held.length > 1 && !strings.slice(from, to + 1).includes('o') ? { row: lowest, from, to } : undefined;
  return { strings, baseFret, ...(barre ? { barre } : {}) };
}
