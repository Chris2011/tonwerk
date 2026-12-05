/**
 * Audio worklet processor: collects the input into a sliding window of 8192 samples (enough to tell low notes
 * apart) and posts a chroma about 12 times a second, with the block's level and the audio-clock time its window ends. Loaded with `?worker&url`, so Vite
 * bundles the chroma code into this file.
 */
import { createChroma } from './chroma';
import { ANALYSIS_WINDOWS } from './windows';

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;
declare const sampleRate: number;
declare const currentFrame: number;

const { size: WINDOW, hop: HOP } = ANALYSIS_WINDOWS.chroma;

class ChromaProcessor extends AudioWorkletProcessor {
  private readonly window = new Float32Array(WINDOW);
  private readonly chroma = createChroma(WINDOW, sampleRate);
  private filled = 0;
  private sinceLast = 0;

  process(inputs: Float32Array[][]): boolean {
    const block = inputs[0]?.[0];
    if (!block) {
      return true;
    }
    const w = this.window;
    w.copyWithin(0, block.length);
    w.set(block, w.length - block.length);
    this.filled = Math.min(w.length, this.filled + block.length);
    this.sinceLast += block.length;
    if (this.filled === w.length && this.sinceLast >= HOP) {
      this.sinceLast = 0;
      let sum = 0;
      for (let i = 0; i < w.length; i++) {
        sum += w[i]! * w[i]!;
      }
      const frame = {
        chroma: Array.from(this.chroma(w)),
        rms: Math.sqrt(sum / w.length),
        // the window ends with this block (the audio clock, not a count: the browser may skip blocks)
        time: (currentFrame + block.length) / sampleRate,
      };
      // MessagePort.postMessage has no target origin; the rule is meant for window.postMessage.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      this.port.postMessage(frame);
    }
    return true;
  }
}

registerProcessor('tonwerk-chroma', ChromaProcessor);
