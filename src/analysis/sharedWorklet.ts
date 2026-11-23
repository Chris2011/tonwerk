import type { AudioEngine } from '@/audio/audioEngine';
import { Emitter, toDisposable, type Disposable } from '@/shared/events';

export type CreateWorkletNode = (context: AudioContext) => AudioWorkletNode;

interface Shared<T> {
  node: AudioWorkletNode;
  results: Emitter<T>;
  users: number;
}

/**
 * An analysis that runs in an audio worklet and posts its results (pitch, chroma …). Everyone listening to the
 * same source shares one worklet (tuner, play-along …); it is removed when the last listener leaves.
 */
export class SharedWorklet<T> {
  private loading?: Promise<void>;
  private readonly shared = new Map<AudioNode, Shared<T>>();
  private readonly createNode: CreateWorkletNode;

  constructor(
    private readonly engine: AudioEngine,
    private readonly moduleUrl: string,
    processorName: string,
    createNode?: CreateWorkletNode,
  ) {
    this.createNode =
      createNode ?? ((context) => new AudioWorkletNode(context, processorName, { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 }));
  }

  /** Calls `onResult` with every result the worklet posts; dispose to stop. */
  async listen(source: AudioNode, onResult: (result: T) => void): Promise<Disposable> {
    const entry = this.shared.get(source) ?? (await this.start(source));
    entry.users++;
    const sub = entry.results.on(onResult);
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

  private async start(source: AudioNode): Promise<Shared<T>> {
    const ctx = this.engine.context;
    this.loading ??= ctx.audioWorklet.addModule(this.moduleUrl);
    await this.loading;
    // A second listener may have started it while the module loaded.
    const existing = this.shared.get(source);
    if (existing) {
      return existing;
    }
    const node = this.createNode(ctx);
    const results = new Emitter<T>();
    node.port.onmessage = (event: MessageEvent<T>) => results.emit(event.data);
    // A silent path to the output keeps the browser rendering the node; nothing becomes audible.
    const mute = ctx.createGain();
    mute.gain.value = 0;
    source.connect(node);
    node.connect(mute).connect(ctx.destination);
    const entry: Shared<T> = { node, results, users: 0 };
    this.shared.set(source, entry);
    return entry;
  }
}
