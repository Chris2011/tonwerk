import type { TunerTarget } from './tunerTarget';

/** How long a string has to stay in tune before it counts as tuned, so a needle passing through does not. */
export const HOLD_MS = 600;

/** Remembers which strings were held in tune long enough. */
export class TunedStrings {
  private readonly tuned = new Set<number>();
  private holding?: { string: number; since: number };

  constructor(private readonly holdMs = HOLD_MS) {}

  /** Feeds the current target at time `now` (ms); returns true when a string became tuned. */
  update(target: TunerTarget | null, now: number): boolean {
    if (!target?.inTune || target.stringIndex === null) {
      this.holding = undefined;
      return false;
    }
    if (this.holding?.string !== target.stringIndex) {
      this.holding = { string: target.stringIndex, since: now };
    }
    if (now - this.holding.since < this.holdMs || this.tuned.has(target.stringIndex)) {
      return false;
    }
    this.tuned.add(target.stringIndex);
    return true;
  }

  list(): number[] {
    return [...this.tuned].sort((a, b) => a - b);
  }

  reset(): void {
    this.tuned.clear();
    this.holding = undefined;
  }
}
