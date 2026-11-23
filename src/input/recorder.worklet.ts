/**
 * Audio worklet that records its input: every block goes to the main thread together with the sample frame it
 * starts at on the audio clock, so a recording lines up exactly with sounds scheduled on the same clock.
 */

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;
declare const currentFrame: number;

class RecorderProcessor extends AudioWorkletProcessor {
  process(inputs: Float32Array[][]): boolean {
    const block = inputs[0]?.[0];
    if (block) {
      // MessagePort.postMessage has no target origin; the rule is meant for window.postMessage.
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      this.port.postMessage({ frame: currentFrame, samples: block.slice() });
    }
    return true;
  }
}

registerProcessor('tonwerk-recorder', RecorderProcessor);
