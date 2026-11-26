/** How far a tap may be off its note and still count (seconds). */
export const TAP_TOLERANCE = 0.12;

export interface RhythmResult {
  /** Per note of the pattern: was it tapped in time? */
  hits: boolean[];
  /** Taps that belong to no note. */
  extra: number;
  correct: boolean;
}

/** Matches taps to the notes they meant (each tap counts for one note at most); all hit and none extra = right. */
export function judgeTaps(notes: readonly number[], taps: readonly number[], tolerance = TAP_TOLERANCE): RhythmResult {
  const left = [...taps];
  const hits = notes.map((note) => {
    const index = left.findIndex((tap) => Math.abs(tap - note) <= tolerance);
    if (index < 0) {
      return false;
    }
    left.splice(index, 1);
    return true;
  });
  return { hits, extra: left.length, correct: hits.every(Boolean) && left.length === 0 };
}
