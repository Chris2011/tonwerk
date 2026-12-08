/**
 * Audio worklet processor: runs the onset detector over the input and posts every onset as it is found –
 * `{ time, strength, centroid }`, `time` on the audio clock (s, ADR-005). Loaded with `?worker&url`, so Vite bundles the
 * detector into this file.
 */
import { createOnsetDetector } from './onset';

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;
declare const sampleRate: number;
declare const currentFrame: number;

/** A render quantum of silence. */
const SILENCE = new Float32Array(128);

class OnsetProcessor extends AudioWorkletProcessor {
  private readonly detector = createOnsetDetector(sampleRate);
  /** Samples the detector got so far. */
  private pushed = 0;

  process(inputs: Float32Array[][]): boolean {
    // without a sounding source the input has no channels: that is silence, and it must count, or the clock slips
    const block = inputs[0]?.[0] ?? SILENCE;
    const onsets = this.detector.push(block);
    this.pushed += block.length;
    // timed back from this block's end on the audio clock, not counted from the start: the browser may skip blocks
    const end = currentFrame + block.length;
    for (const onset of onsets) {
      const message = { time: (end - (this.pushed - onset.sample)) / sampleRate, strength: onset.strength, centroid: onset.centroid };
      // MessagePort.postMessage has no target origin; the rule is meant for window.postMessage.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      this.port.postMessage(message);
    }
    return true;
  }
}

registerProcessor('tonwerk-onset', OnsetProcessor);
