/** Frames a peak stands for: fine enough to zoom in on a word, coarse enough for hours. */
export const FRAMES_PER_PEAK = 256;
const FULL = 32767;

/** The waveform of a recording: for every `FRAMES_PER_PEAK` frames its lowest and highest sample, over all channels. */
export class PeakBuilder {
  private readonly out: number[] = [];
  private low = Infinity;
  private high = -Infinity;
  private count = 0;

  /** The next samples, one array a channel. */
  add(channels: readonly Float32Array[]): void {
    const frames = channels[0]?.length ?? 0;
    for (let i = 0; i < frames; i++) {
      for (const channel of channels) {
        const v = channel[i]!;
        if (v < this.low) {
          this.low = v;
        }
        if (v > this.high) {
          this.high = v;
        }
      }
      if (++this.count === FRAMES_PER_PEAK) {
        this.push();
      }
    }
  }

  /** Low, high, low, high … as 16-bit numbers (±32767 = full scale); frames short of a whole peak make the last one. */
  done(): Int16Array<ArrayBuffer> {
    if (this.count) {
      this.push();
    }
    return Int16Array.from(this.out);
  }

  private push(): void {
    const scaled = (v: number) => Math.round(Math.max(-1, Math.min(1, v)) * FULL);
    this.out.push(scaled(this.low), scaled(this.high));
    this.low = Infinity;
    this.high = -Infinity;
    this.count = 0;
  }
}
