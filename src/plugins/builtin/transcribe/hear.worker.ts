import { loadGraphModel } from '@tensorflow/tfjs-converter';
import { env, setBackend, tensor3d, type Tensor } from '@tensorflow/tfjs-core';
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm';
import plainUrl from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm.wasm?url';
import simdUrl from '@tensorflow/tfjs-backend-wasm/dist/tfjs-backend-wasm-simd.wasm?url';
import modelText from './model/model.json?raw';
import weightsUrl from './model/weights.bin?url';
import { HOP, joinFrames, KEPT, loudnessOf, piecesOf, PIECE, type Activity } from './pieces';

export type Told = { done: number } | { activity: Activity } | { error: string };

const tell = (told: Told, moved: Transferable[] = []) => self.postMessage(told, { transfer: moved });

/** The model Basic Pitch on TensorFlow.js, computed as WebAssembly: as quick on every computer as its processor. */
async function load() {
  // threads need headers the web app is not served with
  env().set('WASM_HAS_MULTITHREAD_SUPPORT', false);
  const at = (url: string) => new URL(url, self.location.href).href;
  setWasmPaths({
    'tfjs-backend-wasm.wasm': at(plainUrl),
    'tfjs-backend-wasm-simd.wasm': at(simdUrl),
    'tfjs-backend-wasm-threaded-simd.wasm': at(simdUrl),
  });
  await setBackend('wasm');
  const { modelTopology, format, signature, weightsManifest } = JSON.parse(modelText);
  const weightData = await (await fetch(at(weightsUrl))).arrayBuffer();
  return loadGraphModel({
    load: async () => ({ modelTopology, format, signature, weightSpecs: weightsManifest[0].weights, weightData }),
  });
}

/** One sound, mono at 22,050 samples a second; the worker ends with it, and its memory. */
self.onmessage = async ({ data: samples }: MessageEvent<Float32Array>) => {
  try {
    const model = await load();
    const pieces = piecesOf(samples);
    const sounding: Float32Array[] = [];
    const begun: Float32Array[] = [];
    for (const [i, piece] of pieces.entries()) {
      const input = tensor3d(piece, [1, PIECE, 1]);
      const [notes, onsets] = model.execute(input, ['Identity_1', 'Identity_2']) as [Tensor, Tensor];
      sounding.push((await notes.data<'float32'>()).slice());
      begun.push((await onsets.data<'float32'>()).slice());
      for (const tensor of [input, notes, onsets]) {
        tensor.dispose();
      }
      tell({ done: (i + 1) / pieces.length });
    }
    const frames = Math.min(pieces.length * KEPT, Math.ceil(samples.length / HOP));
    const loud = loudnessOf(samples, frames);
    const activity = { frames, sounding: joinFrames(sounding, frames), begun: joinFrames(begun, frames), loud };
    tell({ activity }, [activity.sounding.buffer, activity.begun.buffer]);
  } catch (error) {
    tell({ error: String(error) });
  }
};
