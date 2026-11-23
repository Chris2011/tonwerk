import { NOTE_NAMES } from './notes';

/**
 * Chords as pitch-class sets (0 = C … 11 = B). For now the triads a beginner meets first: major and minor on
 * every root. More qualities (7th, sus …) are added here when recognition needs them.
 */
export const CHORD_QUALITIES = {
  major: { intervals: [0, 4, 7], suffix: '' },
  minor: { intervals: [0, 3, 7], suffix: 'm' },
} as const;

export type ChordQuality = keyof typeof CHORD_QUALITIES;

export interface Chord {
  /** Pitch class of the root, 0 = C. */
  root: number;
  quality: ChordQuality;
}

export const chordPitchClasses = ({ root, quality }: Chord): number[] => CHORD_QUALITIES[quality].intervals.map((i) => (root + i) % 12);

/** "Em", "C", "F#m" … */
export const chordName = ({ root, quality }: Chord): string => `${NOTE_NAMES[root]}${CHORD_QUALITIES[quality].suffix}`;

/** Every major and minor triad. */
export const ALL_TRIADS: Chord[] = Array.from({ length: 12 }, (_, root) =>
  (Object.keys(CHORD_QUALITIES) as ChordQuality[]).map((quality) => ({ root, quality })),
).flat();
