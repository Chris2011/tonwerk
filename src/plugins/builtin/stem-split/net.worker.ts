import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import { modelOf, runtime } from './files';
import { BINS, FRAMES, type Stem } from './split';

/** First the stems this worker listens for, then one piece of the mix after another. */
export type Asked = { stems: Stem[] } | { mix: Float32Array<ArrayBuffer> };
export type Heard = { heard: [Stem, Float32Array][] } | { error: string };

const sessions: [Stem, InferenceSession][] = [];
async function load(stems: Stem[]): Promise<void> {
  // threads need headers the web app is not served with: several workers instead
  env.wasm.numThreads = 1;
  env.wasm.wasmBinary = await runtime();
  for (const stem of stems) {
    sessions.push([stem, await InferenceSession.create(await modelOf(stem), { executionProviders: ['wasm'] })]);
  }
}

async function hear(mix: Float32Array<ArrayBuffer>): Promise<[Stem, Float32Array][]> {
  const heard: [Stem, Float32Array][] = [];
  for (const [stem, session] of sessions) {
    const { y } = await session.run({ x: new Tensor('float32', mix, [2, 1, FRAMES, BINS]) });
    heard.push([stem, (y!.data as Float32Array).slice()]);
  }
  return heard;
}

let loaded: Promise<void> | undefined;
self.onmessage = async ({ data }: MessageEvent<Asked>) => {
  try {
    if ('stems' in data) {
      loaded = load(data.stems);
      await loaded;
    } else {
      await loaded;
      const heard = await hear(data.mix);
      self.postMessage({ heard } satisfies Heard, { transfer: heard.map(([, loud]) => loud.buffer) });
    }
  } catch (error) {
    self.postMessage({ error: String(error) } satisfies Heard, {});
  }
};
