import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import type { Stem } from './split';

const CACHE = 'tonwerk-stem-split';
/** Spleeter by Deezer as ONNX files, at one fixed state: what is there later under the same name is another address. */
const FROM = 'https://huggingface.co/Best-Practice/spleeter-4stems-onnx/resolve/486643021f18a4d057d282fff1d11b89a30e9887';

export interface ModelFile {
  url: string;
  bytes: number;
  sha256: string;
}
const file = (stem: Stem, bytes: number, sha256: string): ModelFile => ({ url: `${FROM}/${stem}.fp16.onnx`, bytes, sha256 });
export const FILES: Record<Stem, ModelFile> = {
  vocals: file('vocals', 19_714_141, 'db47148ab1c52709ce694893f532c91abfe3edc4d46238939570e036a22878ca'),
  drums: file('drums', 19_714_140, '7ae4002e5633634674f74dc3356d5875b0da894d59ce0f60e844bb8f9cb8aa92'),
  bass: file('bass', 19_714_139, 'ba4c4949a27222492cca49859901a873b4b71461dc48c7c5a51f93d31eb11f55'),
  other: file('other', 19_714_140, '3cc59116cb7195946ab9596d8ca25984d09c0f8a70db8cf85d063132f97bc61d'),
};

export const openCache = () => caches.open(CACHE);
export const dropCache = () => caches.delete(CACHE);

export async function modelOf(stem: Stem): Promise<ArrayBuffer> {
  const kept = await (await openCache()).match(FILES[stem].url);
  if (!kept) {
    throw new Error(`The model of ${stem} is not there`);
  }
  return kept.arrayBuffer();
}

/** What computes the model, a part of the app. Too large to keep for everyone (14 MB), so it is kept beside the model. */
export async function runtime(): Promise<ArrayBuffer> {
  const url = new URL(wasmUrl, self.location.href).href;
  const cache = await openCache();
  const kept = await cache.match(url);
  if (kept) {
    return kept.arrayBuffer();
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  await cache.put(url, response.clone()).catch(() => {});
  return response.arrayBuffer();
}
