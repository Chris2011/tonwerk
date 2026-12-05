/**
 * Audio worklet processor: collects the input into a sliding window and runs the pitch detector every
 * `hopSize` samples, posting `{ frequency, clarity, rms, time }` to the main thread. Loaded with `?worker&url`,
 * so Vite bundles the detector into this file.
 */
import { createPitchDetector, type PitchOptions } from './pitch';
import { ANALYSIS_WINDOWS } from './windows';

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
  constructor(options?: { processorOptions?: unknown });
}
declare function registerProcessor(name: string, processor: new (options: { processorOptions?: unknown }) => AudioWorkletProcessor): void;
declare const sampleRate: number;
declare const currentFrame: number;

export interface PitchProcessorOptions extends PitchOptions {
  windowSize?: number;
  hopSize?: number;
}

class PitchProcessor extends AudioWorkletProcessor {
  private readonly window: Float32Array;
  private readonly hop: number;
  private readonly detect: ReturnType<typeof createPitchDetector>;
  private filled = 0;
  private sinceLast = 0;

  constructor(options: { processorOptions?: unknown }) {
    super(options);
    const {
      windowSize = ANALYSIS_WINDOWS.pitch.size,
      hopSize = ANALYSIS_WINDOWS.pitch.hop,
      ...pitch
    } = (options.processorOptions ?? {}) as PitchProcessorOptions;
    this.window = new Float32Array(windowSize);
    this.hop = hopSize;
    this.detect = createPitchDetector(windowSize, sampleRate, pitch);
  }

  process(inputs: Float32Array[][]): boolean {
    const block = inputs[0]?.[0];
    if (!block) {
      return true; // no input connected yet; keep the processor alive
    }
    const w = this.window;
    w.copyWithin(0, block.length);
    w.set(block, w.length - block.length);
    this.filled = Math.min(w.length, this.filled + block.length);
    this.sinceLast += block.length;
    if (this.filled === w.length && this.sinceLast >= this.hop) {
      this.sinceLast = 0;
      let sum = 0;
      for (let i = 0; i < w.length; i++) {
        sum += w[i]! * w[i]!;
      }
      const pitch = this.detect(w);
      const estimate = {
        frequency: pitch?.frequency ?? null,
        clarity: pitch?.clarity ?? 0,
        rms: Math.sqrt(sum / w.length),
        // the window ends with this block (the audio clock, not a count: the browser may skip blocks)
        time: (currentFrame + block.length) / sampleRate,
      };
      // MessagePort.postMessage has no target origin; the rule is meant for window.postMessage.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      this.port.postMessage(estimate);
    }
    return true;
  }
}

registerProcessor('tonwerk-pitch', PitchProcessor);
