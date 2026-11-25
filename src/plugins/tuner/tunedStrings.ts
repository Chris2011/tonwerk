import type { TunerTarget } from './tunerTarget';

/** How long a string has to stay close before it counts as tuned, so a needle passing through does not. */
export const HOLD_MS = 500;
/**
 * Close enough to count as tuned. A little wider than the needle's green zone: a real string wobbles by a
 * few cents as it rings out, and the player should still get the green tick.
 */
export const TUNED_CENTS = 5;
/** A dropout this short (a noisy estimate, a gap as the string fades) does not start the hold over. */
export const GRACE_MS = 250;

/** Remembers which strings were held in tune long enough. */
export class TunedStrings {
  private readonly tuned = new Set<number>();
  private holding?: { string: number; since: number; last: number };

  constructor(private readonly holdMs = HOLD_MS) {}

  /** Feeds the current target (null = nothing heard) at time `now` (ms); returns true when a string became tuned. */
  update(target: TunerTarget | null, now: number): boolean {
    const string = target && Math.abs(target.cents) <= TUNED_CENTS ? target.stringIndex : null;
    if (string === null) {
      if (this.holding && now - this.holding.last > GRACE_MS) {
        this.holding = undefined;
      }
      return false;
    }
    if (this.holding?.string !== string) {
      this.holding = { string, since: now, last: now };
    }
    this.holding.last = now;
    if (now - this.holding.since < this.holdMs || this.tuned.has(string)) {
      return false;
    }
    this.tuned.add(string);
    return true;
  }

  /** Something else sounds (the reference tone): the next hold starts from scratch. */
  interrupt(): void {
    this.holding = undefined;
  }

  list(): number[] {
    return [...this.tuned].sort((a, b) => a - b);
  }

  reset(): void {
    this.tuned.clear();
    this.holding = undefined;
  }
}
