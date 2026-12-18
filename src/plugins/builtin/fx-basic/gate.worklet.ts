/** The gate's audio worklet: `gateCore.ts` on every block, the track that opens it (if any) at input 1; knobs come by message. */
import { gateBlock, newGateState, type GateParams } from './gateCore';

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor): void;
declare const sampleRate: number;

class GateProcessor extends AudioWorkletProcessor {
  private params: GateParams;
  private readonly state = newGateState();

  constructor({ processorOptions }: AudioWorkletNodeOptions) {
    super();
    this.params = processorOptions as GateParams;
    this.port.onmessage = ({ data }: MessageEvent<GateParams>) => (this.params = data);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const input = inputs[0] ?? [];
    const output = outputs[0] ?? [];
    if (!input.length) {
      output.forEach((out) => out.fill(0));
    } else {
      gateBlock(input, output, this.params, this.state, sampleRate, inputs[1] ?? []);
    }
    return true;
  }
}

registerProcessor('tonwerk-gate', GateProcessor);
