/** The ducking's audio worklet: `duckCore.ts` on every block; the sound at input 0, the driving track at input 1. */
import { duckBlock, newDuckState, type DuckParams } from './duckCore';

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor): void;
declare const sampleRate: number;

class DuckProcessor extends AudioWorkletProcessor {
  private params: DuckParams;
  private readonly state = newDuckState();

  constructor({ processorOptions }: AudioWorkletNodeOptions) {
    super();
    this.params = processorOptions as DuckParams;
    this.port.onmessage = ({ data }: MessageEvent<DuckParams>) => (this.params = data);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0] ?? [];
    const output = outputs[0] ?? [];
    if (!input.length) {
      output.forEach((out) => out.fill(0));
    } else {
      duckBlock(input, inputs[1] ?? [], output, this.params, this.state, sampleRate);
    }
    return true;
  }
}

registerProcessor('tonwerk-duck', DuckProcessor);
