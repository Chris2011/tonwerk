/** The limiter's audio worklet: `limiterCore.ts` on every block; knobs come at the start, then by message. */
import { limiterBlock, newLimiterState, type LimiterParams, type LimiterState } from './limiterCore';

// The worklet global scope is not part of the DOM typings.
declare abstract class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new (options: AudioWorkletNodeOptions) => AudioWorkletProcessor): void;
declare const sampleRate: number;

class LimiterProcessor extends AudioWorkletProcessor {
  private params: LimiterParams;
  private readonly state: LimiterState;

  constructor({ processorOptions }: AudioWorkletNodeOptions) {
    super();
    this.params = processorOptions as LimiterParams;
    this.state = newLimiterState(sampleRate, this.params);
    this.port.onmessage = ({ data }: MessageEvent<LimiterParams>) => (this.params = data);
  }

  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    limiterBlock(inputs[0] ?? [], outputs[0] ?? [], this.params, this.state, sampleRate);
    return true;
  }
}

registerProcessor('tonwerk-limiter', LimiterProcessor);
