/** Sizes of the drawn neck, in SVG units: a fret, the distance between strings, the room for open strings. */
const FRET = 40;
const STRING = 16;
const OPEN = 24;
const END = 6;
/** Room under the neck for the fret numbers. */
const NUMBERS = 16;

/** Frets with a dot inlay; 12 and 24 have two. */
const DOTS = [3, 5, 7, 9, 15, 17, 19, 21];
const DOUBLE_DOTS = [12, 24];

/**
 * Where everything of a fretboard goes: `strings` lines (0 = top, the highest string, as on tab) and `frets` frets,
 * all equally wide so a phone shows them readably. Left-handed: mirrored, the nut on the right.
 */
export function fretboardLayout(strings: number, frets: number, leftHanded: boolean) {
  const width = OPEN + frets * FRET + END;
  const neck = strings * STRING;
  const x = (at: number) => (leftHanded ? width - at : at);
  const middle = (fret: number) => x(OPEN + (fret - 0.5) * FRET);
  return {
    width,
    height: neck + NUMBERS,
    neck,
    nut: x(OPEN),
    /** Where fret wire `fret` (1 …) is. */
    fretX: (fret: number) => x(OPEN + fret * FRET),
    /** Where a note on `fret` is drawn; 0 (open string) left of the nut. */
    noteX: (fret: number) => (fret === 0 ? x(OPEN / 2) : middle(fret)),
    stringY: (string: number) => STRING / 2 + string * STRING,
    dots: DOTS.filter((fret) => fret <= frets).map((fret) => ({ x: middle(fret), y: [neck / 2] })),
    doubleDots: DOUBLE_DOTS.filter((fret) => fret <= frets).map((fret) => ({ x: middle(fret), y: [neck / 4, (neck * 3) / 4] })),
    /** Fret numbers under the neck, where the dots are. */
    numbers: [...DOTS, ...DOUBLE_DOTS].filter((fret) => fret <= frets).map((fret) => ({ fret, x: middle(fret), y: neck + NUMBERS - 4 })),
  };
}
