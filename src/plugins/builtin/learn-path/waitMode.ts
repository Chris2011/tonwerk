/**
 * Wait mode: a melody moves on only when its next note is played. Each note's first try is what counts (right
 * at once, or not), so a slip followed by the right note is one mistake, not two.
 */
export class WaitMode {
  position = 0;
  private missed = false;

  /** `anyOctave`: a note counts in any octave (singing: a deep voice sings the melody lower). */
  constructor(
    private readonly melody: readonly number[],
    private readonly anyOctave = false,
  ) {}

  get done(): boolean {
    return this.position >= this.melody.length;
  }

  get target(): number | undefined {
    return this.melody[this.position];
  }

  /** A note was played: the first try at the current note to report (`index`, `correct`), or null. */
  play(midi: number): { index: number; correct: boolean } | null {
    if (this.done) {
      return null;
    }
    const index = this.position;
    const correct = this.anyOctave ? (midi - this.melody[index]! + 1200) % 12 === 0 : midi === this.melody[index];
    const report = this.missed ? null : { index, correct };
    if (correct) {
      this.position++;
      this.missed = false;
    } else {
      this.missed = true;
    }
    return report;
  }
}
