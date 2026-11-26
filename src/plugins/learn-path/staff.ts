/**
 * Where a note sits on a five-line staff. Positions count in steps (line, space, line …) from the bottom line:
 * 0 = bottom line, 1 = the space above it, 8 = top line; below 0 and above 8 need ledger lines.
 */
/** `guitar`: the treble clef with a small 8 below – guitar music is written an octave above how it sounds. */
export type Clef = 'treble' | 'bass' | 'guitar';

/** Letter steps per pitch class; a sharp sits on the letter below (C# on C) and gets a ♯. */
const STEPS = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6] as const;
const SHARPS = new Set([1, 3, 6, 8, 10]);

/** Diatonic step of a note counted from C-1 (7 per octave). */
const diatonic = (midi: number) => Math.floor(midi / 12) * 7 + STEPS[((midi % 12) + 12) % 12]!;

/** The sounding note on the bottom line: E4 in the treble clef, G2 in the bass clef, E3 for guitar (written E4). */
const BOTTOM = { treble: diatonic(64), bass: diatonic(43), guitar: diatonic(52) } as const;

export interface StaffNote {
  position: number;
  sharp: boolean;
  /** Positions of the ledger lines this note needs (even positions outside 0 … 8). */
  ledgers: number[];
}

export function staffNote(midi: number, clef: Clef): StaffNote {
  const position = diatonic(midi) - BOTTOM[clef];
  const ledgers: number[] = [];
  for (let p = -2; p >= position; p -= 2) {
    ledgers.push(p);
  }
  for (let p = 10; p <= position; p += 2) {
    ledgers.push(p);
  }
  return { position, sharp: SHARPS.has(((midi % 12) + 12) % 12), ledgers };
}

/** The letter of a note as beginners name it (C D E F G A B); a sharp keeps its letter. */
export const letterOf = (midi: number): string => 'CDEFGAB'[STEPS[((midi % 12) + 12) % 12]!]!;
