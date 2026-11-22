/**
 * Drawings of the headstocks, one per instrument family, in a 220-wide coordinate space. Generic shapes on
 * purpose: no brand outlines (they are trademarks). `top`/`bottom` are the plate's vertical extent; posts are
 * where the strings wind, keys where the player turns.
 */
export const W = 220;
const C = W / 2;

export type Family = 'guitar' | 'bass' | 'ukulele' | 'scroll' | 'mandolin' | 'banjo' | 'balalaika';
export type KeyStyle = 'machine' | 'peg' | 'button';

export interface FamilyShape {
  /** Outline of the headstock plate. */
  plate(top: number, bottom: number): string;
  /** x of the string posts and of the keys, per side. */
  postX: { left: number; right: number };
  keyX: { left: number; right: number };
  key: KeyStyle;
  /** Size of the key (half width, half height). */
  keySize: { rx: number; ry: number };
  /** Nut width at the bottom of the plate. */
  nut: { left: number; right: number };
  /** Violin family: a scroll above the peg box. */
  scroll?: boolean;
}

export const FAMILY_OF: Record<string, Family> = {
  'bass-4': 'bass',
  'bass-5': 'bass',
  ukulele: 'ukulele',
  cavaquinho: 'ukulele',
  violin: 'scroll',
  viola: 'scroll',
  cello: 'scroll',
  mandolin: 'mandolin',
  balalaika: 'balalaika',
  'banjo-4': 'banjo',
  'banjo-5': 'banjo',
};

export const SHAPES: Record<Family, FamilyShape> = {
  // Six-a-side-style plate, tapering to the nut, with a soft crown.
  guitar: {
    plate: (t, b) => `M 80 ${b} L 46 ${t + 26} Q 44 ${t} 72 ${t} Q ${C} ${t - 10} 148 ${t} Q 176 ${t} 174 ${t + 26} L 140 ${b} Z`,
    postX: { left: 66, right: 154 },
    keyX: { left: 18, right: W - 18 },
    key: 'machine',
    keySize: { rx: 9, ry: 13 },
    nut: { left: 80, right: 140 },
  },
  // Bigger plate and keys for the thick strings.
  bass: {
    plate: (t, b) => `M 82 ${b} L 42 ${t + 30} Q 40 ${t} 70 ${t} Q ${C} ${t - 12} 150 ${t} Q 180 ${t} 178 ${t + 30} L 138 ${b} Z`,
    postX: { left: 64, right: 156 },
    keyX: { left: 16, right: W - 16 },
    key: 'machine',
    keySize: { rx: 11, ry: 16 },
    nut: { left: 82, right: 138 },
  },
  // Small, rounded head with friction buttons.
  ukulele: {
    plate: (t, b) => `M 84 ${b} L 62 ${t + 30} Q 60 ${t} ${C} ${t - 4} Q 160 ${t} 158 ${t + 30} L 136 ${b} Z`,
    postX: { left: 78, right: 142 },
    keyX: { left: 36, right: W - 36 },
    key: 'button',
    keySize: { rx: 9, ry: 9 },
    nut: { left: 86, right: 134 },
  },
  // Peg box: pegs run through its walls, the scroll curls on top.
  scroll: {
    plate: (t, b) => `M 92 ${b} L 88 ${t + 18} Q 88 ${t + 6} 98 ${t + 6} L 122 ${t + 6} Q 132 ${t + 6} 132 ${t + 18} L 128 ${b} Z`,
    postX: { left: 92, right: 128 },
    keyX: { left: 44, right: W - 44 },
    key: 'peg',
    keySize: { rx: 16, ry: 9 },
    nut: { left: 94, right: 126 },
    scroll: true,
  },
  // Paddle head with a curl at the top.
  mandolin: {
    plate: (t, b) =>
      `M 84 ${b} L 56 ${t + 34} Q 50 ${t + 6} 78 ${t} Q 96 ${t - 6} ${C} ${t + 8} Q 124 ${t - 6} 142 ${t} Q 170 ${t + 6} 164 ${t + 34} L 136 ${b} Z`,
    postX: { left: 72, right: 148 },
    keyX: { left: 26, right: W - 26 },
    key: 'machine',
    keySize: { rx: 8, ry: 11 },
    nut: { left: 84, right: 136 },
  },
  // Round peghead with planetary knobs.
  banjo: {
    plate: (t, b) => `M 80 ${b} L 52 ${t + 46} Q 44 ${t - 6} ${C} ${t - 6} Q 176 ${t - 6} 168 ${t + 46} L 140 ${b} Z`,
    postX: { left: 70, right: 150 },
    keyX: { left: 24, right: W - 24 },
    key: 'button',
    keySize: { rx: 10, ry: 10 },
    nut: { left: 82, right: 138 },
  },
  // Narrow head that widens a little to the top.
  balalaika: {
    plate: (t, b) => `M 88 ${b} L 66 ${t + 14} Q 66 ${t} 80 ${t} L 140 ${t} Q 154 ${t} 154 ${t + 14} L 132 ${b} Z`,
    postX: { left: 80, right: 140 },
    keyX: { left: 34, right: W - 34 },
    key: 'machine',
    keySize: { rx: 8, ry: 11 },
    nut: { left: 88, right: 132 },
  },
};

export const shapeOf = (instrument: string): FamilyShape => SHAPES[FAMILY_OF[instrument] ?? 'guitar'];
