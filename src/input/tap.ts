import { toDisposable, type Disposable } from '@/shared/events';

/** A block of samples and the frame of the audio clock it begins at. */
export interface TapBlock {
  frame: number;
  samples: Float32Array;
}

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();

/** Listens in on a node, sample by sample, until disposed: for recording. Mono. */
export async function tapNode(source: AudioNode, recorderUrl: string, onBlock: (block: TapBlock) => void): Promise<Disposable> {
  const ctx = source.context;
  let module = loaded.get(ctx);
  if (!module) {
    module = ctx.audioWorklet.addModule(recorderUrl);
    loaded.set(ctx, module);
  }
  await module;
  const recorder = new AudioWorkletNode(ctx, 'tonwerk-recorder', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
  recorder.port.onmessage = (event: MessageEvent<TapBlock>) => onBlock(event.data);
  // A silent path to the output keeps the browser rendering the recorder.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(recorder);
  recorder.connect(mute).connect(ctx.destination);
  return toDisposable(() => {
    recorder.port.onmessage = null;
    source.disconnect(recorder);
    recorder.disconnect();
    mute.disconnect();
  });
}
