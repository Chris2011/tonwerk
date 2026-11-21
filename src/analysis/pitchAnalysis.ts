import type { AudioEngine } from '@/audio/audioEngine';
import { Emitter, toDisposable, type Disposable } from '@/shared/events';
import type { PitchEstimate } from './pitchTracker';

export type CreatePitchNode = (context: AudioContext) => AudioWorkletNode;

interface Shared {
  node: AudioWorkletNode;
  estimates: Emitter<PitchEstimate>;
  users: number;
}

/**
 * Pitch estimates for any source node, computed in an audio worklet. Everyone listening to the same
 * source shares one worklet (tuner, play-along …); it is removed when the last listener leaves.
 */
export class PitchAnalysis {
  private loading?: Promise<void>;
  private readonly shared = new Map<AudioNode, Shared>();

  constructor(
    private readonly engine: AudioEngine,
    private readonly moduleUrl: string,
    private readonly createNode: CreatePitchNode = (context) =>
      new AudioWorkletNode(context, 'tonwerk-pitch', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 }),
  ) {}

  /** Calls `onEstimate` about 23 times a second with the raw estimate; dispose to stop. */
  async listen(source: AudioNode, onEstimate: (estimate: PitchEstimate) => void): Promise<Disposable> {
    const entry = this.shared.get(source) ?? (await this.start(source));
    entry.users++;
    const sub = entry.estimates.on(onEstimate);
    return toDisposable(() => {
      sub.dispose();
      if (--entry.users === 0) {
        entry.node.port.onmessage = null;
        source.disconnect(entry.node);
        entry.node.disconnect();
        this.shared.delete(source);
      }
    });
  }

  private async start(source: AudioNode): Promise<Shared> {
    const ctx = this.engine.context;
    this.loading ??= ctx.audioWorklet.addModule(this.moduleUrl);
    await this.loading;
    // A second listener may have started it while the module loaded.
    const existing = this.shared.get(source);
    if (existing) {
      return existing;
    }
    const node = this.createNode(ctx);
    const estimates = new Emitter<PitchEstimate>();
    node.port.onmessage = (event: MessageEvent<PitchEstimate>) => estimates.emit(event.data);
    // A silent path to the output keeps the browser rendering the node; nothing becomes audible.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    source.connect(node);
    node.connect(mute).connect(ctx.destination);
    const entry: Shared = { node, estimates, users: 0 };
    this.shared.set(source, entry);
    return entry;
  }
}
