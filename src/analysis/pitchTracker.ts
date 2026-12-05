export interface PitchEstimate {
  /** Detected frequency in Hz, or null when the block had no clear pitch. */
  frequency: number | null;
  clarity: number;
  /** Level of the block (RMS, 0 … 1). */
  rms: number;
  /** Audio clock (s) at the end of the window it was found in (ADR-005). */
  time: number;
}

export interface TrackerOptions {
  /** Estimates in the median; more = calmer but slower. */
  size?: number;
  /** Blocks quieter than this (dBFS) count as silence. */
  gateDb?: number;
  /** Estimates less periodic than this are ignored. */
  minClarity?: number;
}

const cents = (f: number, ref: number) => 1200 * Math.log2(f / ref);

/**
 * Turns raw estimates into a steady pitch: noise gate, clarity filter, octave error correction
 * and a median over the last few estimates. A real octave change is accepted once it persists.
 */
export class PitchTracker {
  private readonly size: number;
  private readonly gateRms: number;
  private readonly minClarity: number;
  private history: number[] = [];
  private misses = 0;
  private octaveJumps = 0;

  constructor({ size = 5, gateDb = -55, minClarity = 0.8 }: TrackerOptions = {}) {
    this.size = size;
    this.gateRms = 10 ** (gateDb / 20);
    this.minClarity = minClarity;
  }

  /** Feeds one estimate; returns the smoothed frequency, or null while there is no steady pitch. */
  push({ frequency, clarity, rms }: PitchEstimate): number | null {
    if (frequency === null || rms < this.gateRms || clarity < this.minClarity) {
      if (++this.misses >= this.size) {
        this.reset();
      }
      return this.current();
    }
    this.misses = 0;
    const f = this.correctOctave(frequency);
    this.history.push(f);
    if (this.history.length > this.size) {
      this.history.shift();
    }
    return this.current();
  }

  /** Median of the history, or null when it is empty. */
  current(): number | null {
    if (!this.history.length) {
      return null;
    }
    const sorted = [...this.history].sort((x, y) => x - y);
    const mid = sorted.length >> 1;
    return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  }

  reset(): void {
    this.history = [];
    this.misses = 0;
    this.octaveJumps = 0;
  }

  private correctOctave(frequency: number): number {
    const ref = this.current();
    if (ref === null) {
      return frequency;
    }
    const up = Math.abs(cents(frequency, ref * 2)) < 50;
    const down = Math.abs(cents(frequency, ref / 2)) < 50;
    if (!up && !down) {
      this.octaveJumps = 0;
      return frequency;
    }
    // A persistent jump is a real octave change: start over with the new pitch.
    if (++this.octaveJumps > this.size >> 1) {
      this.history = [];
      this.octaveJumps = 0;
      return frequency;
    }
    return up ? frequency / 2 : frequency * 2;
  }
}
