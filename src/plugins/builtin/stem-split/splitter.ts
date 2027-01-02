import { shallowRef } from 'vue';
import { AppError, type ServiceMap } from '@/plugin-api';
import { RATE, type Stem } from './split';
import type { Job, Told } from './split.worker';

type Store = ServiceMap['audio']['store'];

/** Each takes some 300 MB: one on a phone, else as many as leave half of the processor to the rest. */
function sideBySide(): number {
  const { hardwareConcurrency = 2 } = navigator;
  return matchMedia('(pointer: coarse)').matches ? 1 : Math.max(1, Math.min(4, Math.floor(hardwareConcurrency / 2)));
}

/** Takes one sound apart at a time, in workers, into new sources of the audio store; `progress` is 0 … 1 while it does. */
export function createSplitter(store: Store) {
  const progress = shallowRef<number>();
  let stop = () => {};

  /** The ids of the sources, one for each of `groups`, at `RATE`. */
  async function split(channels: Float32Array<ArrayBuffer>[], groups: Stem[][]): Promise<string[]> {
    if (progress.value !== undefined) {
      throw new AppError('stem-split.busy', 'Another sound is being taken apart');
    }
    progress.value = 0;
    const length = channels[0]!.length;
    const sources: Awaited<ReturnType<Store['create']>>[] = [];
    try {
      const free = await store.free();
      if (free !== undefined && free < groups.length * channels.length * length * 4) {
        throw new AppError('audio.full', 'No room for the tracks');
      }
      let fail = (_error: AppError) => {};
      for (let i = 0; i < groups.length; i++) {
        sources.push(await store.create({ sampleRate: RATE, channels: channels.length }, (error) => fail(error)));
      }
      await new Promise<void>((resolve, reject) => {
        const worker = new Worker(new URL('./split.worker.ts', import.meta.url), { type: 'module' });
        const end = (settle: () => void) => {
          worker.terminate();
          settle();
        };
        fail = (error) => end(() => reject(error));
        stop = () => fail(new AppError('stem-split.stopped', 'Stopped'));
        worker.onmessage = ({ data }: MessageEvent<Told>) => {
          if ('parts' in data) {
            progress.value = data.done;
            data.parts.forEach((part, i) => sources[i]!.write(part));
          } else if ('end' in data) {
            end(resolve);
          } else {
            fail(new AppError('stem-split.failed', data.error));
          }
        };
        worker.onerror = (event) => fail(new AppError('stem-split.failed', event.message));
        const job: Job = { channels, groups, side: sideBySide() };
        worker.postMessage(
          job,
          channels.map((samples) => samples.buffer),
        );
      });
      const made = await Promise.all(sources.map((source) => source.finish()));
      if (made.some(({ frames }) => frames !== length)) {
        await Promise.all(made.map(({ id }) => store.remove(id)));
        sources.length = 0;
        throw new AppError('audio.full', 'No room for the tracks');
      }
      return made.map(({ id }) => id);
    } catch (error) {
      await Promise.all(sources.map((source) => source.discard().catch(() => {})));
      throw error;
    } finally {
      progress.value = undefined;
      stop = () => {};
    }
  }
  return { progress, split, stop: () => stop() };
}
export type Splitter = Pick<ReturnType<typeof createSplitter>, 'progress' | 'split' | 'stop'>;
