/** Chords for beginners on the guitar – major and minor triads, the ones the chord analysis knows. */
export const BEGINNER_CHORDS = ['Em', 'Am', 'C', 'G', 'D', 'E', 'A', 'Dm'] as const;
/** The chord change challenge lasts this long. */
export const CHALLENGE_SECONDS = 60;

/** The next chord to ask for: any of the pool but the one just played. */
export function nextChord(pool: readonly string[], last: string | undefined, random: () => number = Math.random): string {
  const choices = pool.filter((chord) => chord !== last);
  return choices[Math.floor(random() * choices.length)] ?? pool[0]!;
}

/**
 * Counts the changes between two chords as they are heard (a chord name, or null for nothing clear): the first of
 * the two to sound starts, every change to the other one counts. Other chords and silence change nothing.
 */
export function createChangeCounter(a: string, b: string) {
  let last: string | undefined;
  let changes = 0;
  return {
    push(chord: string | null): number {
      if (chord === a || chord === b) {
        if (last && chord !== last) {
          changes++;
        }
        last = chord;
      }
      return changes;
    },
    get changes() {
      return changes;
    },
  };
}
