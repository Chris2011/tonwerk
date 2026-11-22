import type { PegLayout } from './headstockLayout';

/**
 * Drawings of the headstocks, one per instrument family, in a 220-wide coordinate space. Modelled on how the
 * instruments are built, but generic on purpose: no brand outlines (they are trademarks). `top`/`bottom` are
 * the plate's vertical extent; posts are where the strings wind, keys where the player turns.
 */
export const W = 220;
const C = W / 2;

export type Family = 'guitar' | 'bass' | 'ukulele' | 'scroll' | 'mandolin' | 'banjo' | 'balalaika';
/** tulip: enclosed guitar machine · clover: big open-gear bass key · peg: violin peg · pearl: round button. */
export type KeyStyle = 'tulip' | 'clover' | 'peg' | 'pearl';
/** Colour of the plate's face: dark veneer, natural maple, or warm wood. */
export type Face = 'veneer' | 'maple' | 'wood';

export interface FamilyShape {
  layout: PegLayout;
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
  face: Face;
  /** Edge: a light wood binding (guitars, mandolin) or just the wood's own edge. */
  edge: 'binding' | 'plain';
  /** A string retainer pressing the treble strings down behind the nut. */
  retainer?: boolean;
  /** Violin family: a scroll above an open peg box. */
  scroll?: boolean;
  /** Thickness of the thickest string (px); thinner strings scale down. */
  gauge: number;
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
  // Three-a-side plate with a dark veneer, light binding and a soft crown.
  guitar: {
    layout: 'split',
    plate: (t, b) => `M 82 ${b} L 46 ${t + 30} Q 42 ${t + 4} 66 ${t} Q ${C} ${t - 10} 154 ${t} Q 178 ${t + 4} 174 ${t + 30} L 138 ${b} Z`,
    postX: { left: 66, right: 154 },
    keyX: { left: 16, right: W - 16 },
    key: 'tulip',
    keySize: { rx: 8, ry: 12 },
    nut: { left: 82, right: 138 },
    face: 'veneer',
    edge: 'binding',
    gauge: 2.4,
  },
  // All keys in a row on one side, big open gears with clover wings, a long natural maple head.
  bass: {
    layout: 'inline',
    plate: (t, b) =>
      `M 84 ${b} L 44 ${b - 34} L 40 ${t + 26} Q 40 ${t} 66 ${t} Q 112 ${t - 4} 142 ${t + 14} Q 164 ${t + 30} 150 ${t + 62} Q 136 ${t + 96} 140 ${b - 30} L 136 ${b} Z`,
    postX: { left: 66, right: 66 },
    keyX: { left: 14, right: 14 },
    key: 'clover',
    keySize: { rx: 13, ry: 15 },
    nut: { left: 84, right: 136 },
    edge: 'plain',
    face: 'maple',
    retainer: true,
    gauge: 4.2,
  },
  // Small, rounded head with friction pegs (pearl buttons).
  ukulele: {
    layout: 'split',
    plate: (t, b) => `M 86 ${b} L 62 ${t + 30} Q 60 ${t + 2} ${C} ${t - 4} Q 160 ${t + 2} 158 ${t + 30} L 134 ${b} Z`,
    postX: { left: 78, right: 142 },
    keyX: { left: 38, right: W - 38 },
    key: 'pearl',
    keySize: { rx: 10, ry: 10 },
    nut: { left: 88, right: 132 },
    edge: 'plain',
    face: 'wood',
    gauge: 1.8,
  },
  // Open peg box: the pegs run through its walls, the scroll curls on top.
  scroll: {
    layout: 'split',
    plate: (t, b) => `M 92 ${b} L 86 ${t + 22} Q 86 ${t + 8} 98 ${t + 8} L 122 ${t + 8} Q 134 ${t + 8} 134 ${t + 22} L 128 ${b} Z`,
    postX: { left: 94, right: 126 },
    keyX: { left: 46, right: W - 46 },
    key: 'peg',
    keySize: { rx: 17, ry: 10 },
    nut: { left: 94, right: 126 },
    edge: 'plain',
    face: 'maple',
    scroll: true,
    gauge: 2.2,
  },
  // Paddle head with a curl at the top, small pearl buttons.
  mandolin: {
    layout: 'split',
    plate: (t, b) =>
      `M 86 ${b} L 58 ${t + 36} Q 50 ${t + 8} 76 ${t} Q 94 ${t - 6} ${C} ${t + 8} Q 126 ${t - 6} 144 ${t} Q 170 ${t + 8} 162 ${t + 36} L 134 ${b} Z`,
    postX: { left: 72, right: 148 },
    keyX: { left: 30, right: W - 30 },
    key: 'pearl',
    keySize: { rx: 8, ry: 8 },
    nut: { left: 86, right: 134 },
    face: 'veneer',
    edge: 'binding',
    gauge: 1.6,
  },
  // Round peghead with planetary tuners.
  banjo: {
    layout: 'split',
    plate: (t, b) => `M 82 ${b} L 52 ${t + 48} Q 42 ${t - 8} ${C} ${t - 8} Q 178 ${t - 8} 168 ${t + 48} L 138 ${b} Z`,
    postX: { left: 70, right: 150 },
    keyX: { left: 26, right: W - 26 },
    key: 'pearl',
    keySize: { rx: 11, ry: 11 },
    nut: { left: 84, right: 136 },
    edge: 'plain',
    face: 'veneer',
    gauge: 1.8,
  },
  // Narrow head that widens a little to the top.
  balalaika: {
    layout: 'split',
    plate: (t, b) => `M 88 ${b} L 66 ${t + 14} Q 66 ${t} 80 ${t} L 140 ${t} Q 154 ${t} 154 ${t + 14} L 132 ${b} Z`,
    postX: { left: 80, right: 140 },
    keyX: { left: 36, right: W - 36 },
    key: 'tulip',
    keySize: { rx: 8, ry: 11 },
    nut: { left: 88, right: 132 },
    edge: 'plain',
    face: 'wood',
    gauge: 1.8,
  },
};

export const shapeOf = (instrument: string): FamilyShape => SHAPES[FAMILY_OF[instrument] ?? 'guitar'];
