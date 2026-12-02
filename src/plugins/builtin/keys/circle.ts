/**
 * The circle of fifths as drawn: twelve segments, C at the top, clockwise a fifth up each. Majors in the outer ring,
 * their relative minors in the inner one. Coordinates in a 400 × 400 box around (200, 200).
 */
export const CENTER = 200;
export const RINGS = { outer: [128, 196], inner: [72, 128] } as const;
export type Ring = keyof typeof RINGS;

const point = (radius: number, degrees: number) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${(CENTER + radius * Math.cos(a)).toFixed(2)} ${(CENTER + radius * Math.sin(a)).toFixed(2)}`;
};

/** The SVG path of segment `index` (0 = top) between two radii. */
export function segmentPath(index: number, ring: Ring): string {
  const [inner, outer] = RINGS[ring];
  const from = index * 30 - 15;
  const to = index * 30 + 15;
  return `M ${point(outer, from)} A ${outer} ${outer} 0 0 1 ${point(outer, to)} L ${point(inner, to)} A ${inner} ${inner} 0 0 0 ${point(inner, from)} Z`;
}

/** Where a segment's label sits: the middle of the segment, `shift` towards the outside. */
export function labelAt(index: number, ring: Ring, shift = 0): { x: number; y: number } {
  const [inner, outer] = RINGS[ring];
  const a = ((index * 30 - 90) * Math.PI) / 180;
  const r = (inner + outer) / 2 + shift;
  return { x: CENTER + r * Math.cos(a), y: CENTER + r * Math.sin(a) };
}

/** The degree of the chords next to the key's major (offset −1 … 1), per mode and ring. */
const ROMANS: Record<'major' | 'minor', Record<Ring, Record<number, string>>> = {
  major: { outer: { [-1]: 'IV', 0: 'I', 1: 'V' }, inner: { [-1]: 'ii', 0: 'vi', 1: 'iii' } },
  minor: { outer: { [-1]: 'VI', 0: 'III', 1: 'VII' }, inner: { [-1]: 'iv', 0: 'i', 1: 'v' } },
};
/** The degree a segment's chord has in the chosen key – its six chords sit side by side – or undefined. */
export function romanAt(index: number, ring: Ring, majorIndex: number, mode: 'major' | 'minor'): string | undefined {
  const offset = ((index - majorIndex + 18) % 12) - 6;
  return ROMANS[mode][ring][offset];
}
