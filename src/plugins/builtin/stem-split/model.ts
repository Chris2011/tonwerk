import { shallowRef } from 'vue';
import { AppError } from '@/plugin-api';
import { dropCache, FILES, openCache, runtime, type ModelFile } from './files';

const files = Object.values(FILES);
export const MODEL_BYTES = files.reduce((sum, { bytes }) => sum + bytes, 0);

const hex = (data: ArrayBuffer) => [...new Uint8Array(data)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** The model on this device: fetched once when asked for, and kept. `there`: undefined until it was looked for. */
export function createModel() {
  const there = shallowRef<boolean>();
  /** 0 … 1 while it is on its way. */
  const loading = shallowRef<number>();
  let stopping: AbortController | undefined;

  async function look(): Promise<boolean> {
    try {
      const cache = await openCache();
      const kept = await Promise.all(files.map(({ url }) => cache.match(url)));
      there.value = kept.every(Boolean);
    } catch {
      there.value = false; // no cache here: a private window, or no https
    }
    return there.value;
  }

  async function fetchFile({ url, sha256 }: ModelFile, signal: AbortSignal, onBytes: (count: number) => void): Promise<void> {
    const cache = await openCache();
    if (await cache.match(url)) {
      return;
    }
    const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok || !response.body) {
      throw new Error(`${response.status} ${url}`);
    }
    const parts: Uint8Array<ArrayBuffer>[] = [];
    const reader = response.body.getReader();
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      parts.push(next.value);
      onBytes(next.value.length);
    }
    const data = await new Blob(parts).arrayBuffer();
    if (hex(await crypto.subtle.digest('SHA-256', data)) !== sha256) {
      throw new Error(`Not the file that was expected: ${url}`);
    }
    await cache.put(url, new Response(data));
  }

  /** Throws `stem-split.busy`, `.noStorage`, `.stopped` or `.notFetched`; files that came whole stay for the next try. */
  async function get(): Promise<void> {
    if (loading.value !== undefined) {
      throw new AppError('stem-split.busy', 'The model is on its way');
    }
    if (await look()) {
      return;
    }
    if (!globalThis.caches || !globalThis.crypto?.subtle) {
      throw new AppError('stem-split.noStorage', 'This browser keeps no files here');
    }
    const { signal } = (stopping = new AbortController());
    loading.value = 0;
    try {
      let bytes = 0;
      for (const file of files) {
        const before = bytes;
        await fetchFile(file, signal, (count) => (loading.value = (bytes += count) / MODEL_BYTES));
        bytes = before + file.bytes;
        loading.value = bytes / MODEL_BYTES;
      }
      await runtime(); // so that it works offline from now on
      await look();
    } catch (error) {
      throw new AppError(signal.aborted ? 'stem-split.stopped' : 'stem-split.notFetched', String(error));
    } finally {
      loading.value = undefined;
    }
  }

  async function remove(): Promise<void> {
    await dropCache();
    await look();
  }
  return { there, loading, look, get, remove, stop: () => stopping?.abort() };
}
export type Model = ReturnType<typeof createModel>;
