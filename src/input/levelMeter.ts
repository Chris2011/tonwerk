export interface Level {
  /** Root mean square, 0 … 1. */
  rms: number;
  /** Highest absolute sample, 0 … 1. */
  peak: number;
  /** RMS in dBFS, −Infinity for silence; 0 is full scale. */
  db: number;
  /** A sample reached full scale: the input gain is too high. */
  clipping: boolean;
}

const CLIP = 0.99;

/** Level of a block of samples (−1 … 1). */
export function measureLevel(samples: ArrayLike<number>): Level {
  let sum = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    sum += s * s;
    peak = Math.max(peak, Math.abs(s));
  }
  const rms = samples.length ? Math.sqrt(sum / samples.length) : 0;
  return { rms, peak, db: 20 * Math.log10(rms), clipping: peak >= CLIP };
}

/** Reads the current level of a node; poll `read()` once per frame from the UI. */
export class LevelMeter {
  private readonly analyser: AnalyserNode;
  private readonly buffer: Float32Array<ArrayBuffer>;

  constructor(
    context: BaseAudioContext,
    private readonly source: AudioNode,
  ) {
    this.analyser = context.createAnalyser();
    this.analyser.fftSize = 2048;
    this.buffer = new Float32Array(this.analyser.fftSize);
    source.connect(this.analyser);
  }

  read(): Level {
    this.analyser.getFloatTimeDomainData(this.buffer);
    return measureLevel(this.buffer);
  }

  dispose(): void {
    this.source.disconnect(this.analyser);
  }
}
