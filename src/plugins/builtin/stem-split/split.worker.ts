import type { Asked, Heard } from './net.worker';
import { piecesIn, split, STEMS, type Estimate, type Stem } from './split';

/** A sound at `RATE`, one channel or two; `side`: how many of the four models are computed side by side. */
export interface Job {
  channels: Float32Array<ArrayBuffer>[];
  groups: Stem[][];
  side: number;
}
/** The next samples of every group, one array a channel. */
export type Told = { done: number; parts: Float32Array<ArrayBuffer>[][] } | { end: true } | { error: string };

const tell = (told: Told, transfer: Transferable[] = []) => self.postMessage(told, { transfer });

/** Workers of this worker, which end with it. */
function estimator(side: number): Estimate {
  const nets = Array.from({ length: side }, (_, n) => {
    const worker = new Worker(new URL('./net.worker.ts', import.meta.url), { type: 'module' });
    worker.postMessage({ stems: STEMS.filter((_stem, i) => i % side === n) } satisfies Asked, []);
    return worker;
  });
  const ask = (net: Worker, mix: Float32Array<ArrayBuffer>) =>
    new Promise<[Stem, Float32Array][]>((resolve, reject) => {
      net.onmessage = ({ data }: MessageEvent<Heard>) => ('heard' in data ? resolve(data.heard) : reject(new Error(data.error)));
      net.onerror = (event) => reject(new Error(event.message));
      net.postMessage({ mix } satisfies Asked, []);
    });
  return async (mix) => Object.fromEntries((await Promise.all(nets.map((net) => ask(net, mix)))).flat()) as Record<Stem, Float32Array>;
}

self.onmessage = async ({ data: { channels, groups, side } }: MessageEvent<Job>) => {
  try {
    const [left, right = left] = channels as [Float32Array, Float32Array?];
    const pieces = piecesIn(left.length);
    let done = 0;
    for await (const out of split([left, right], groups, estimator(side))) {
      const parts = out.map((both) => both.slice(0, channels.length));
      tell(
        { done: ++done / pieces, parts },
        parts.flat().map((samples) => samples.buffer),
      );
    }
    tell({ end: true });
  } catch (error) {
    tell({ error: String(error) });
  }
};
